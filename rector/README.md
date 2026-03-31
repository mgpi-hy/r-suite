# Rector

Multi-agent task orchestrator. Takes a task, routes it through specialized Claude instances, produces a work product. Not a chatbot; a pipeline.

Latin *rector*: the one who steers. Forked from [Polycameralism](../mad_science/polycameralism/), which models a mind *being*. Rector models a mind *doing*.

## Requirements

- **Claude Code CLI** (`claude`) on PATH
- **Claude Max subscription** (all calls go through CLI, no API key needed)
- **Python 3.10+**
- For GUI: `pip install -r requirements.txt` (FastAPI, uvicorn, websockets)
- For GUI frontend: Node.js 18+

## Usage

### CLI

```bash
# single task
python rector.py "refactor the auth module to use dependency injection" -d /path/to/project

# interactive REPL
python rector.py -i -d /path/to/project

# debug mode (shows every layer firing)
python rector.py "write unit tests for parser.py" -d . --debug
```

### GUI

```bash
# install dependencies (once)
pip install -r requirements.txt
cd ui && npm install && npm run build && cd ..

# launch (opens browser)
python rector.py --gui -d /path/to/project
```

The GUI shows the pipeline in real time: stages lighting up as they fire, specialist cards appearing with their outputs, tension scores, escalation decisions. Everything the debug log shows, but visual.

### REPL commands

| Command | What it does |
|---------|-------------|
| `debug` | Toggle debug output |
| `scan`  | Print workspace state |
| `stats` | Show API usage stats |
| `quit`  | Exit |

## Architecture

```
FREE LAYERS (no API calls)
  Scanner       file tree, git status, project type detection
  Classifier    code / write / research / analyze
  Stall         exploit/explore tradeoff, anti-circling
  Habits        learned specialist patterns per project
  Memory        prior session state, conventions, gotchas
  Router        integrates all signals, selects specialists

HAIKU (cheap, parallel)
  5 Sensors     scope, errors, quality, dependencies, relevance

SONNET (selective)
  6 Specialists planner, executor, critic, researcher, debugger, synthesizer

INTEGRATION (Sonnet, parallel)
  2 Tracks      generative + critical, with cross-talk
  1 Integrator  assembles final output

OPUS (on-demand)
  Integrator escalates when tracks disagree or complexity is high
```

### Four modes

Each mode activates a different specialist configuration, because the brain doesn't run one general-purpose processor on different tasks either.

- **code**: planner → executor → critic, with researcher parallel and debugger on error
- **write**: planner → executor → critic, with researcher parallel and synthesizer for multi-section work
- **research**: planner → researcher → synthesizer → critic
- **analyze**: planner → researcher → executor → critic, with debugger on error

### Cost

Full pipeline: 6 Haiku + 3-6 Sonnet + 0-1 Opus calls per task.

Fast path (simple tasks): 1 Haiku + 3 Sonnet. The router skips sensors and integration tracks when the task doesn't need them.

## Multi-Agent Orchestration

One orchestrator manages multiple concurrent pipeline instances. You never need more than one orchestrator; it manages a thread pool of parallel pipelines.

```
┌──────────────────────────────┐
│     ORCHESTRATOR (one)       │
│                              │
│  ┌────────┐ ┌────────┐      │
│  │pipeline│ │pipeline│ ...   │
│  │  #1    │ │  #2    │       │
│  └────────┘ └────────┘       │
└──────────────────────────────┘
```

Agents are registered with the orchestrator. Tasks are organized as a DAG with dependencies. The orchestrator walks the graph, spawning pipelines as dependencies resolve:

```python
from orchestrator import Orchestrator, TaskGraph

orch = Orchestrator(project_dir="/path/to/project")
orch.register("researcher", agent_type="rector")
orch.register("coder", agent_type="rector")

graph = TaskGraph()
graph.add("research", agent="researcher", task="Find auth best practices")
graph.add("implement", agent="coder", task="Build auth module", depends_on=["research"])

results = orch.execute(graph)
```

Three agent types: `rector` (full pipeline), `cli` (raw Claude call), `function` (Python callable).

## Files

| File | Layer | What it does |
|------|-------|-------------|
| `rector.py` | Engine | Wires the full pipeline, CLI entry point |
| `server.py` | GUI | FastAPI + WebSocket, serves frontend |
| `orchestrator.py` | Multi-agent | Task graph execution, agent pool |
| `client.py` | Infra | All Claude CLI subprocess calls |
| `scanner.py` | Free | Workspace state: file tree, git, project type |
| `classifier.py` | Free/Haiku | Task mode + feature classification |
| `stall.py` | Free | Exploit/explore, momentum tracking |
| `habits.py` | Free | Specialist pattern learning, JSON persistence |
| `memory.py` | Free | Per-project state across sessions |
| `router.py` | Free | Mode config, specialist selection, tool assignment |
| `sensors.py` | Haiku | 5 parallel perception sensors |
| `specialists.py` | Sonnet | 6 functional specialists with tools |
| `tracks.py` | Sonnet | Generative + critical integration tracks |
| `integrator.py` | Sonnet/Opus | Final assembly, escalation logic |
| `ui/` | Frontend | React dashboard for pipeline visualization |

## State

Rector persists per-project state in `.rector/` inside the target project directory:

```
.rector/
  state.json    task history, conventions, gotchas
  habits.json   specialist co-activation patterns
```

## See also

- `SPEC.md` in this directory for the full design document, including the neurological argument for the architecture
