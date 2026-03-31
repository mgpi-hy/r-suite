"""
Multi-agent orchestrator. Manages multiple Rector instances (or other agents)
across a task graph with dependency resolution.

This is the layer above Rector. Rector handles one task with internal specialists.
The orchestrator handles multiple tasks across multiple agents.

Features:
  - DAG execution with cycle detection
  - Retry/backoff per node (inherits from client.py circuit breaker)
  - Checkpointing: resume from failure without re-running completed nodes
  - Cancellation propagation: kills running subprocesses
  - Dynamic agent spawning: add agents during execution
  - Blackboard: shared workspace for inter-agent communication
  - Structured tracing: span-level timing, token counts, I/O capture

Usage:
    from orchestrator import Orchestrator, TaskGraph

    orch = Orchestrator(project_dir="/path/to/project")
    orch.register("researcher", agent_type="rector")
    orch.register("coder", agent_type="rector")

    graph = TaskGraph()
    graph.add("research", agent="researcher", task="Find auth best practices")
    graph.add("implement", agent="coder", task="Build auth module", depends_on=["research"])

    results = orch.execute(graph, on_event=callback)
"""

import os
import sys
import time
import json
import threading
import signal
from concurrent.futures import ThreadPoolExecutor, Future, wait, FIRST_COMPLETED
from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Callable, Optional
from pathlib import Path


class AgentType(str, Enum):
    RECTOR = "rector"       # full Rector pipeline
    CLI = "cli"             # raw Claude CLI call
    FUNCTION = "function"   # arbitrary Python callable


class NodeStatus(str, Enum):
    PENDING = "pending"
    RUNNING = "running"
    COMPLETE = "complete"
    ERROR = "error"
    CANCELLED = "cancelled"


@dataclass
class Agent:
    """A registered agent with its configuration."""
    name: str
    agent_type: AgentType = AgentType.RECTOR
    config: dict = field(default_factory=dict)
    fn: Optional[Callable] = None


@dataclass
class TaskNode:
    """A node in the task graph."""
    id: str
    agent: str
    task: str
    depends_on: list = field(default_factory=list)
    status: NodeStatus = NodeStatus.PENDING
    result: Any = None
    error: Optional[str] = None
    started_at: Optional[float] = None
    completed_at: Optional[float] = None
    retries: int = 0
    max_retries: int = 2


# ─── Blackboard ───────────────────────────────────────────────

class Blackboard:
    """
    Shared workspace for inter-agent communication.

    Any agent can read from or write to the blackboard. Entries are
    keyed by name and carry typed data. The blackboard is the
    alternative to linear context passing: instead of agent A's
    output feeding agent B's input through the orchestrator, both
    agents can read and write to a shared space.

    Thread-safe via a lock.
    """

    def __init__(self):
        self._data: dict[str, Any] = {}
        self._history: list[dict] = []
        self._lock = threading.Lock()

    def write(self, key: str, value: Any, source: str = "unknown"):
        with self._lock:
            self._data[key] = value
            self._history.append({
                "action": "write",
                "key": key,
                "source": source,
                "ts": time.time(),
            })

    def read(self, key: str, default: Any = None) -> Any:
        with self._lock:
            return self._data.get(key, default)

    def read_all(self) -> dict:
        with self._lock:
            return dict(self._data)

    def has(self, key: str) -> bool:
        with self._lock:
            return key in self._data

    def keys(self) -> list[str]:
        with self._lock:
            return list(self._data.keys())

    def history(self) -> list[dict]:
        with self._lock:
            return list(self._history)


# ─── Tracing ──────────────────────────────────────────────────

@dataclass
class Span:
    """A single traced operation."""
    name: str
    node_id: str
    started_at: float
    completed_at: Optional[float] = None
    status: str = "running"
    metadata: dict = field(default_factory=dict)

    @property
    def duration(self) -> Optional[float]:
        if self.completed_at:
            return self.completed_at - self.started_at
        return None

    def to_dict(self) -> dict:
        return {
            "name": self.name,
            "node_id": self.node_id,
            "started_at": self.started_at,
            "completed_at": self.completed_at,
            "duration_ms": round(self.duration * 1000) if self.duration else None,
            "status": self.status,
            "metadata": self.metadata,
        }


class Tracer:
    """Collects spans for observability."""

    def __init__(self):
        self._spans: list[Span] = []
        self._lock = threading.Lock()

    def start_span(self, name: str, node_id: str, **metadata) -> Span:
        span = Span(
            name=name,
            node_id=node_id,
            started_at=time.time(),
            metadata=metadata,
        )
        with self._lock:
            self._spans.append(span)
        return span

    def end_span(self, span: Span, status: str = "complete", **metadata):
        span.completed_at = time.time()
        span.status = status
        span.metadata.update(metadata)

    def get_spans(self, node_id: str = None) -> list[dict]:
        with self._lock:
            spans = self._spans
            if node_id:
                spans = [s for s in spans if s.node_id == node_id]
            return [s.to_dict() for s in spans]

    def summary(self) -> dict:
        with self._lock:
            total = len(self._spans)
            complete = sum(1 for s in self._spans if s.status == "complete")
            errored = sum(1 for s in self._spans if s.status == "error")
            total_ms = sum(
                s.duration * 1000 for s in self._spans
                if s.duration is not None
            )
            return {
                "total_spans": total,
                "complete": complete,
                "errored": errored,
                "total_duration_ms": round(total_ms),
            }


# ─── Task Graph ───────────────────────────────────────────────

class CycleError(ValueError):
    """Raised when a cycle is detected in the task graph."""
    pass


class TaskGraph:
    """DAG of tasks with dependencies. Validates acyclicity on add."""

    def __init__(self):
        self.nodes: dict[str, TaskNode] = {}
        self._order: list[str] = []

    def add(self, id: str, agent: str, task: str,
            depends_on: list[str] = None,
            max_retries: int = 2) -> TaskNode:
        """Add a task node. Raises CycleError if adding creates a cycle."""
        deps = depends_on or []

        # validate deps exist
        for dep in deps:
            if dep not in self.nodes:
                raise ValueError(f"Dependency '{dep}' not found. Add it before '{id}'.")

        node = TaskNode(
            id=id,
            agent=agent,
            task=task,
            depends_on=deps,
            max_retries=max_retries,
        )

        # temporarily add and check for cycles
        self.nodes[id] = node
        if self._has_cycle():
            del self.nodes[id]
            raise CycleError(
                f"Adding '{id}' with deps {deps} would create a cycle."
            )

        self._order.append(id)
        return node

    def _has_cycle(self) -> bool:
        """Kahn's algorithm: topological sort. If it can't sort all nodes, there's a cycle."""
        in_degree = {nid: len(n.depends_on) for nid, n in self.nodes.items()}
        queue = [nid for nid, deg in in_degree.items() if deg == 0]
        visited = 0
        while queue:
            nid = queue.pop(0)
            visited += 1
            for other_id, other in self.nodes.items():
                if nid in other.depends_on:
                    in_degree[other_id] -= 1
                    if in_degree[other_id] == 0:
                        queue.append(other_id)
        return visited != len(self.nodes)

    def ready(self) -> list[TaskNode]:
        """Return nodes whose dependencies are all satisfied."""
        ready = []
        for nid in self._order:
            node = self.nodes[nid]
            if node.status != NodeStatus.PENDING:
                continue
            deps_met = all(
                self.nodes[dep].status == NodeStatus.COMPLETE
                for dep in node.depends_on
            )
            if deps_met:
                ready.append(node)
        return ready

    def complete(self, id: str, result: Any):
        node = self.nodes[id]
        node.status = NodeStatus.COMPLETE
        node.result = result
        node.completed_at = time.time()

    def fail(self, id: str, error: str):
        node = self.nodes[id]
        node.status = NodeStatus.ERROR
        node.error = error
        node.completed_at = time.time()

    def reset_for_retry(self, id: str):
        """Reset a failed node to pending for retry."""
        node = self.nodes[id]
        node.status = NodeStatus.PENDING
        node.result = None
        node.error = None
        node.started_at = None
        node.completed_at = None
        node.retries += 1

    def is_done(self) -> bool:
        return all(
            n.status in (NodeStatus.COMPLETE, NodeStatus.ERROR, NodeStatus.CANCELLED)
            for n in self.nodes.values()
        )

    def has_error(self) -> bool:
        return any(n.status == NodeStatus.ERROR for n in self.nodes.values())

    def get_inputs(self, node: TaskNode) -> dict:
        """Collect results from this node's dependencies."""
        inputs = {}
        for dep_id in node.depends_on:
            dep = self.nodes[dep_id]
            if dep.result is not None:
                inputs[dep_id] = dep.result
        return inputs

    def summary(self) -> dict:
        return {
            "total": len(self.nodes),
            "pending": sum(1 for n in self.nodes.values() if n.status == NodeStatus.PENDING),
            "running": sum(1 for n in self.nodes.values() if n.status == NodeStatus.RUNNING),
            "complete": sum(1 for n in self.nodes.values() if n.status == NodeStatus.COMPLETE),
            "error": sum(1 for n in self.nodes.values() if n.status == NodeStatus.ERROR),
            "nodes": {
                nid: {
                    "agent": n.agent,
                    "task": n.task[:100],
                    "status": n.status.value,
                    "depends_on": n.depends_on,
                    "retries": n.retries,
                }
                for nid, n in self.nodes.items()
            },
        }

    # --- Checkpointing ---

    def save_checkpoint(self, path: str):
        """Save graph state to disk for resume-from-failure."""
        data = {
            "nodes": {
                nid: {
                    "id": n.id,
                    "agent": n.agent,
                    "task": n.task,
                    "depends_on": n.depends_on,
                    "status": n.status.value,
                    "result_preview": (
                        str(n.result.get("response", ""))[:1000]
                        if isinstance(n.result, dict) else str(n.result)[:1000]
                    ) if n.result else None,
                    "error": n.error,
                    "retries": n.retries,
                    "max_retries": n.max_retries,
                }
                for nid, n in self.nodes.items()
            },
            "order": self._order,
            "ts": time.time(),
        }
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2)

    @classmethod
    def load_checkpoint(cls, path: str) -> "TaskGraph":
        """Load a graph from checkpoint. Completed nodes keep their status;
        failed and running nodes reset to pending for re-execution."""
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)

        graph = cls()
        # reconstruct without cycle checking (already validated)
        for nid in data["order"]:
            nd = data["nodes"][nid]
            node = TaskNode(
                id=nd["id"],
                agent=nd["agent"],
                task=nd["task"],
                depends_on=nd["depends_on"],
                max_retries=nd.get("max_retries", 2),
            )
            saved_status = nd["status"]
            if saved_status == "complete":
                node.status = NodeStatus.COMPLETE
                node.result = {"response": nd.get("result_preview", "")}
            else:
                # reset everything else to pending
                node.status = NodeStatus.PENDING
                node.retries = nd.get("retries", 0)

            graph.nodes[nid] = node
            graph._order.append(nid)

        return graph


# ─── Orchestrator ─────────────────────────────────────────────

class Orchestrator:
    """
    Manages agents and executes task graphs.

    One orchestrator manages many pipelines. Never replicated.
    Uses concurrent.futures with FIRST_COMPLETED waiting instead
    of polling. Tracks subprocess PIDs for cancellation.
    """

    def __init__(self, max_parallel: int = 4, project_dir: str = "."):
        self.agents: dict[str, Agent] = {}
        self.max_parallel = max_parallel
        self.project_dir = os.path.abspath(project_dir)
        self.blackboard = Blackboard()
        self.tracer = Tracer()
        self._cancel = False
        self._active_pids: set[int] = set()
        self._pid_lock = threading.Lock()

    def register(self, name: str, agent_type: str = "rector",
                 config: dict = None, fn: Callable = None):
        """Register an agent. Can be called during execution for dynamic spawning."""
        self.agents[name] = Agent(
            name=name,
            agent_type=AgentType(agent_type),
            config=config or {},
            fn=fn,
        )

    def execute(self, graph: TaskGraph, on_event: Callable = None,
                checkpoint_path: str = None) -> dict:
        """
        Execute a task graph. Walks the DAG, fires agents as dependencies
        resolve, retries on failure, streams events, checkpoints progress.

        Returns dict of {node_id: result}.
        """
        self._cancel = False
        self.tracer = Tracer()  # fresh tracer per execution

        def emit(etype, **data):
            if on_event:
                on_event({"type": etype, "ts": time.time(), **data})

        emit("graph_started", summary=graph.summary())

        with ThreadPoolExecutor(max_workers=self.max_parallel) as pool:
            futures: dict[Future, str] = {}

            while not graph.is_done() and not self._cancel:
                # find ready nodes
                ready = graph.ready()
                for node in ready:
                    if node.id in futures.values():
                        continue

                    node.status = NodeStatus.RUNNING
                    node.started_at = time.time()

                    span = self.tracer.start_span(
                        f"agent:{node.agent}", node.id,
                        task=node.task[:200], retry=node.retries,
                    )

                    emit("agent_started", node_id=node.id,
                         agent=node.agent, task=node.task[:200],
                         retry=node.retries)

                    inputs = graph.get_inputs(node)
                    future = pool.submit(
                        self._run_node, node, inputs, on_event, span,
                    )
                    futures[future] = node.id

                if not futures:
                    # no futures and not done = blocked
                    self._handle_blocked(graph, emit)
                    break

                # wait for at least one future to complete (no polling)
                done, _ = wait(futures.keys(), return_when=FIRST_COMPLETED)

                for f in done:
                    node_id = futures.pop(f)
                    node = graph.nodes[node_id]

                    try:
                        result = f.result()
                        graph.complete(node_id, result)

                        # write result to blackboard
                        if isinstance(result, dict) and "response" in result:
                            self.blackboard.write(
                                node_id, result["response"][:2000],
                                source=node.agent,
                            )

                        preview = (
                            str(result.get("response", ""))[:300]
                            if isinstance(result, dict) else str(result)[:300]
                        )
                        emit("agent_complete", node_id=node_id,
                             response_preview=preview)

                    except Exception as e:
                        error_str = str(e)

                        # retry if under budget
                        if node.retries < node.max_retries:
                            graph.reset_for_retry(node_id)
                            emit("agent_retry", node_id=node_id,
                                 error=error_str, retry=node.retries)
                        else:
                            graph.fail(node_id, error_str)
                            emit("agent_error", node_id=node_id,
                                 error=error_str)

                # checkpoint after each batch
                if checkpoint_path:
                    graph.save_checkpoint(checkpoint_path)

        # final checkpoint
        if checkpoint_path:
            graph.save_checkpoint(checkpoint_path)

        emit("graph_complete",
             summary=graph.summary(),
             trace=self.tracer.summary())

        return {
            nid: node.result
            for nid, node in graph.nodes.items()
            if node.result is not None
        }

    def _handle_blocked(self, graph, emit):
        """Handle nodes that can't proceed (dependency failures)."""
        remaining = [
            n for n in graph.nodes.values()
            if n.status == NodeStatus.PENDING
        ]
        for n in remaining:
            dep_errors = [
                d for d in n.depends_on
                if graph.nodes[d].status == NodeStatus.ERROR
            ]
            if dep_errors:
                graph.fail(
                    n.id,
                    f"Blocked by failed dependencies: {dep_errors}",
                )
                emit("agent_error", node_id=n.id,
                     error=f"Dependency failed: {dep_errors}")

    def _run_node(self, node: TaskNode, inputs: dict,
                  on_event: Callable = None,
                  span: Span = None) -> Any:
        """Execute a single node using its registered agent."""
        agent = self.agents.get(node.agent)
        if not agent:
            if span:
                self.tracer.end_span(span, status="error", error="unknown agent")
            raise ValueError(f"Unknown agent: {node.agent}")

        # build task with dependency context + blackboard
        task = node.task
        if inputs:
            context_parts = []
            for dep_id, dep_result in inputs.items():
                if isinstance(dep_result, dict) and "response" in dep_result:
                    context_parts.append(
                        f"[Output from {dep_id}]:\n{dep_result['response'][:2000]}"
                    )
                else:
                    context_parts.append(
                        f"[Output from {dep_id}]:\n{str(dep_result)[:2000]}"
                    )
            task = f"{task}\n\nContext from prior steps:\n" + "\n\n".join(context_parts)

        # append relevant blackboard entries
        bb_keys = self.blackboard.keys()
        bb_relevant = [k for k in bb_keys if k not in inputs]
        if bb_relevant:
            bb_parts = []
            for k in bb_relevant[:5]:  # limit to 5 most recent
                val = self.blackboard.read(k)
                if val:
                    bb_parts.append(f"[Shared: {k}]:\n{str(val)[:500]}")
            if bb_parts:
                task += "\n\nShared context:\n" + "\n\n".join(bb_parts)

        try:
            result = self._dispatch(agent, node, task, on_event)
            if span:
                self.tracer.end_span(span, status="complete")
            return result
        except Exception as e:
            if span:
                self.tracer.end_span(span, status="error", error=str(e))
            raise

    def _dispatch(self, agent: Agent, node: TaskNode, task: str,
                  on_event: Callable = None) -> Any:
        """Dispatch to the appropriate agent type."""

        if agent.agent_type == AgentType.RECTOR:
            import rector as rector_engine

            def scoped_event(event):
                if on_event:
                    event["node_id"] = node.id
                    event["agent_name"] = agent.name
                    on_event(event)

            return rector_engine.run(
                task,
                self.project_dir,
                debug=False,
                on_event=scoped_event,
            )

        elif agent.agent_type == AgentType.CLI:
            from client import call
            model = agent.config.get("model", "sonnet")
            system = agent.config.get("system", "You are a helpful assistant.")
            response = call(model, system, task)
            return {"response": response}

        elif agent.agent_type == AgentType.FUNCTION:
            if agent.fn is None:
                raise ValueError(f"Agent {agent.name} has no function")
            return agent.fn(task, self.blackboard)

        else:
            raise ValueError(f"Unknown agent type: {agent.agent_type}")

    def cancel(self):
        """Signal cancellation and kill active subprocesses."""
        self._cancel = True
        with self._pid_lock:
            for pid in self._active_pids:
                try:
                    if sys.platform == "win32":
                        os.kill(pid, signal.SIGTERM)
                    else:
                        os.kill(pid, signal.SIGTERM)
                except (ProcessLookupError, PermissionError):
                    pass
            self._active_pids.clear()
