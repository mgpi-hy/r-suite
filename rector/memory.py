"""
Memory. Per-project state persistence.

Rector's memory is workspace-aware, not narrative. It tracks:
- Task history (what was attempted, results)
- Project conventions (discovered patterns, build commands, etc.)
- Known gotchas (things that broke and how they were fixed)
- Checkpoints for multi-session work
"""

import json
import os
from datetime import datetime


def init(project_dir):
    """Initialize memory for a project. Returns config dict."""
    rector_dir = os.path.join(project_dir, ".rector")
    os.makedirs(rector_dir, exist_ok=True)
    state_file = os.path.join(rector_dir, "state.json")
    checkpoints_dir = os.path.join(rector_dir, "checkpoints")
    os.makedirs(checkpoints_dir, exist_ok=True)
    return {"state_file": state_file, "checkpoints_dir": checkpoints_dir}


def load(config):
    """Load project state."""
    state_file = config["state_file"]
    if not os.path.exists(state_file):
        return {
            "created": datetime.now().isoformat(),
            "task_history": [],
            "conventions": {},
            "gotchas": [],
            "last_task": "",
            "session_count": 0,
        }
    try:
        with open(state_file, "r") as f:
            return json.load(f)
    except (json.JSONDecodeError, IOError):
        return {
            "created": datetime.now().isoformat(),
            "task_history": [],
            "conventions": {},
            "gotchas": [],
            "last_task": "",
            "session_count": 0,
        }


def save(config, state):
    state_file = config["state_file"]
    with open(state_file, "w") as f:
        json.dump(state, f, indent=2)


def record_task(state, task, mode, success, details=""):
    """Record a completed task."""
    entry = {
        "timestamp": datetime.now().isoformat(),
        "task": task[:500],
        "mode": mode,
        "success": success,
        "details": details[:300],
    }
    state["task_history"].append(entry)
    # keep last 50 tasks
    state["task_history"] = state["task_history"][-50:]
    state["last_task"] = task[:200]
    return state


def add_convention(state, key, value):
    """Record a discovered project convention."""
    state["conventions"][key] = value
    return state


def add_gotcha(state, gotcha):
    """Record a known gotcha."""
    if gotcha not in state["gotchas"]:
        state["gotchas"].append(gotcha)
    # keep last 20
    state["gotchas"] = state["gotchas"][-20:]
    return state


def save_checkpoint(config, task_id, data):
    """Save a checkpoint for multi-session work."""
    checkpoints_dir = config["checkpoints_dir"]
    path = os.path.join(checkpoints_dir, f"{task_id}.json")
    with open(path, "w") as f:
        json.dump({
            "timestamp": datetime.now().isoformat(),
            "data": data,
        }, f, indent=2)


def load_checkpoint(config, task_id):
    """Load a checkpoint."""
    checkpoints_dir = config["checkpoints_dir"]
    path = os.path.join(checkpoints_dir, f"{task_id}.json")
    if not os.path.exists(path):
        return None
    try:
        with open(path, "r") as f:
            return json.load(f)
    except (json.JSONDecodeError, IOError):
        return None


def get_context_summary(state):
    """Build a context string from memory for prompt injection."""
    lines = []

    if state.get("last_task"):
        lines.append(f"Last task: {state['last_task']}")

    lines.append(f"Sessions on this project: {state.get('session_count', 0)}")

    conventions = state.get("conventions", {})
    if conventions:
        lines.append("Project conventions:")
        for k, v in conventions.items():
            lines.append(f"  {k}: {v}")

    gotchas = state.get("gotchas", [])
    if gotchas:
        lines.append("Known gotchas:")
        for g in gotchas[-5:]:
            lines.append(f"  - {g}")

    recent = state.get("task_history", [])[-3:]
    if recent:
        lines.append("Recent tasks:")
        for t in recent:
            status = "ok" if t["success"] else "FAILED"
            lines.append(f"  [{status}] {t['task'][:100]}")

    return "\n".join(lines) if lines else "No prior session data."
