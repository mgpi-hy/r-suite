"""
Rector GUI server. FastAPI + WebSocket for real-time pipeline streaming.

Architecture:
  ONE server process
  ONE orchestrator instance (singleton)
  MANY concurrent pipeline executions managed by that orchestrator

The orchestrator is the top layer. It manages a pool of Rector pipeline
instances (the lower layers). You never need multiple orchestrators;
one orchestrator can run as many parallel pipelines as resources allow.

Launch: python rector.py --gui
Or:     python server.py [-d project_dir] [--port 8420]
"""

import os
import sys
import json
import asyncio
import time
import webbrowser
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

# ensure rector modules are importable
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

try:
    from fastapi import FastAPI, WebSocket, WebSocketDisconnect
    from fastapi.staticfiles import StaticFiles
    from fastapi.responses import FileResponse, JSONResponse
    import uvicorn
except ImportError:
    print("GUI requires: pip install fastapi uvicorn[standard] websockets")
    print("Run: pip install -r requirements.txt")
    sys.exit(1)

import threading
import rector as rector_engine
import scanner
from orchestrator import Orchestrator, TaskGraph

app = FastAPI(title="Rector", docs_url=None, redoc_url=None)

# --- Singleton state ---
# One orchestrator manages all pipeline instances.
# The server never creates more than one.

_project_dir = "."
_debug = False
_task_history = []
_active_tasks = {}   # ws_id -> threading.Event (cancel signal)
_orchestrator = None  # initialized in launch()


def get_orchestrator() -> Orchestrator:
    """Return the singleton orchestrator, creating if needed."""
    global _orchestrator
    if _orchestrator is None:
        _orchestrator = Orchestrator(
            max_parallel=4,
            project_dir=_project_dir,
        )
        # register a default rector agent
        _orchestrator.register("rector", agent_type="rector")
    return _orchestrator


# --- REST endpoints ---

@app.get("/api/status")
async def status():
    orch = get_orchestrator()
    return {
        "project": os.path.basename(os.path.abspath(_project_dir)),
        "project_dir": os.path.abspath(_project_dir),
        "agents": list(orch.agents.keys()),
        "max_parallel": orch.max_parallel,
    }


@app.get("/api/history")
async def history():
    return JSONResponse(_task_history)


@app.get("/api/scan")
async def scan():
    ws = scanner.scan(os.path.abspath(_project_dir))
    return {
        "files": len(ws["tree"]),
        "languages": ws["project_type"]["languages"],
        "summary": ws["summary"][:1000],
    }


@app.get("/api/agents")
async def list_agents():
    """List registered agents and their configs."""
    orch = get_orchestrator()
    return {
        name: {
            "type": agent.agent_type.value,
            "config": agent.config,
        }
        for name, agent in orch.agents.items()
    }


@app.post("/api/agents/register")
async def register_agent(body: dict):
    """Register a new agent. Body: {name, type?, config?}"""
    orch = get_orchestrator()
    name = body.get("name")
    if not name:
        return JSONResponse({"error": "name required"}, status_code=400)
    orch.register(
        name,
        agent_type=body.get("type", "rector"),
        config=body.get("config", {}),
    )
    return {"registered": name}


# --- WebSocket: real-time pipeline streaming ---

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    ws_id = id(websocket)
    executor = ThreadPoolExecutor(max_workers=4)
    loop = asyncio.get_event_loop()

    try:
        while True:
            raw = await websocket.receive_text()
            msg = json.loads(raw)
            action = msg.get("action")

            if action == "submit":
                # Single task: run one Rector pipeline
                task = msg.get("task", "").strip()
                project = msg.get("project_dir", _project_dir)
                if not task:
                    await websocket.send_json({"type": "error", "message": "Empty task"})
                    continue

                queue = asyncio.Queue()
                cancel_event = threading.Event()
                _active_tasks[ws_id] = cancel_event

                def on_event(event, _q=queue):
                    loop.call_soon_threadsafe(_q.put_nowait, event)

                def run_task():
                    return rector_engine.run(
                        task, project,
                        debug=_debug,
                        on_event=on_event,
                        cancelled_event=cancel_event,
                    )

                await websocket.send_json({
                    "type": "task_started",
                    "task": task,
                    "ts": time.time(),
                })

                future = loop.run_in_executor(executor, run_task)
                await _stream_events(websocket, ws_id, future, queue)

                try:
                    result = future.result()
                    entry = _make_history_entry(task, result)
                    _task_history.append(entry)
                    await websocket.send_json({"type": "task_complete", **entry})
                except Exception as e:
                    await websocket.send_json({"type": "error", "message": str(e)})

                _active_tasks.pop(ws_id, None)

            elif action == "submit_graph":
                # Multi-agent: run a task graph through the orchestrator
                # Expected: {action: "submit_graph", nodes: [{id, agent, task, depends_on?}, ...]}
                nodes = msg.get("nodes", [])
                if not nodes:
                    await websocket.send_json({"type": "error", "message": "Empty graph"})
                    continue

                queue = asyncio.Queue()
                cancel_event_graph = threading.Event()
                _active_tasks[ws_id] = cancel_event_graph
                orch = get_orchestrator()

                def on_graph_event(event, _q=queue):
                    loop.call_soon_threadsafe(_q.put_nowait, event)

                graph = TaskGraph()
                for node in nodes:
                    graph.add(
                        id=node["id"],
                        agent=node.get("agent", "rector"),
                        task=node["task"],
                        depends_on=node.get("depends_on", []),
                    )

                await websocket.send_json({
                    "type": "graph_submitted",
                    "ts": time.time(),
                    "summary": graph.summary(),
                })

                def run_graph():
                    return orch.execute(graph, on_event=on_graph_event)

                future = loop.run_in_executor(executor, run_graph)
                await _stream_events(websocket, ws_id, future, queue)

                try:
                    results = future.result()
                    await websocket.send_json({
                        "type": "graph_results",
                        "ts": time.time(),
                        "summary": graph.summary(),
                        "results": {
                            nid: (r.get("response", str(r))[:500] if isinstance(r, dict) else str(r)[:500])
                            for nid, r in results.items()
                        },
                    })
                except Exception as e:
                    await websocket.send_json({"type": "error", "message": str(e)})

                _active_tasks.pop(ws_id, None)

            elif action == "cancel":
                cancel_ev = _active_tasks.get(ws_id)
                if cancel_ev is not None:
                    cancel_ev.set()
                orch = get_orchestrator()
                orch.cancel()

            elif action == "history":
                await websocket.send_json({
                    "type": "history",
                    "tasks": _task_history,
                })

    except WebSocketDisconnect:
        _active_tasks.pop(ws_id, None)
    except Exception as e:
        _active_tasks.pop(ws_id, None)
        try:
            await websocket.send_json({"type": "error", "message": str(e)})
        except Exception:
            pass


async def _stream_events(websocket, ws_id, future, queue):
    """Stream events from an async queue until the future completes."""
    while not future.done():
        try:
            event = await asyncio.wait_for(queue.get(), timeout=0.1)
            await websocket.send_json(event)
        except asyncio.TimeoutError:
            continue
        cancel_ev = _active_tasks.get(ws_id)
        if cancel_ev is not None and cancel_ev.is_set():
            break

    # drain remaining
    while not queue.empty():
        event = await queue.get()
        await websocket.send_json(event)


def _make_history_entry(task, result):
    entry = {
        "task": task,
        "ts": time.time(),
        "mode": result["mode"],
        "specialists": result["specialists"],
        "escalated": result["escalated"],
        "tension": result["tension"],
        "fast_path": result["fast_path"],
        "response_preview": result["response"][:500],
        "usage": result["usage"],
    }
    if "trace" in result:
        entry["trace"] = result["trace"]
    if result.get("cancelled"):
        entry["cancelled"] = True
    return entry


# --- Static file serving ---

ui_dist = Path(__file__).parent / "ui" / "dist"

if ui_dist.exists():
    app.mount("/assets", StaticFiles(directory=str(ui_dist / "assets")), name="assets")

    @app.get("/{path:path}")
    async def serve_spa(path: str):
        file_path = ui_dist / path
        if file_path.exists() and file_path.is_file():
            return FileResponse(str(file_path))
        return FileResponse(str(ui_dist / "index.html"))


def launch(project_dir=".", port=8420, debug=False):
    """Launch the GUI server and open browser."""
    global _project_dir, _debug, _orchestrator
    _project_dir = os.path.abspath(project_dir)
    _debug = debug

    # initialize the singleton orchestrator
    _orchestrator = Orchestrator(
        max_parallel=4,
        project_dir=_project_dir,
    )
    _orchestrator.register("rector", agent_type="rector")

    print(f"  Rector GUI starting on http://localhost:{port}")
    print(f"  Project: {os.path.basename(_project_dir)}")
    print(f"  Orchestrator: 1 instance, {_orchestrator.max_parallel} parallel pipelines")

    if ui_dist.exists():
        webbrowser.open(f"http://localhost:{port}")
    else:
        print(f"  UI not built. Run: cd rector/ui && npm install && npm run build")
        print(f"  Or for dev: cd rector/ui && npm run dev")

    uvicorn.run(app, host="0.0.0.0", port=port, log_level="warning")


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="Rector GUI Server")
    parser.add_argument("-d", "--dir", default=".", help="Project directory")
    parser.add_argument("--port", type=int, default=8420, help="Port (default: 8420)")
    parser.add_argument("--debug", action="store_true", help="Debug mode")
    args = parser.parse_args()
    launch(project_dir=args.dir, port=args.port, debug=args.debug)
