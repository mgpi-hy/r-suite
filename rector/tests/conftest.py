"""
Shared fixtures for Rector tests.

Provides: temp project directories, mock clients, sample task descriptions,
pre-built classification dicts, and workspace scan results.
"""

import json
import os
import sys
import pytest

# put the rector source dir on the path so imports work
RECTOR_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if RECTOR_DIR not in sys.path:
    sys.path.insert(0, RECTOR_DIR)


# ── temp project directory ──────────────────────────────────

@pytest.fixture
def tmp_project(tmp_path):
    """
    Create a minimal fake project directory with some files,
    a .rector/ dir, and a git-like structure.
    """
    # source files
    (tmp_path / "main.py").write_text("print('hello')\n")
    (tmp_path / "utils.py").write_text("def add(a, b): return a + b\n")
    (tmp_path / "package.json").write_text('{"name": "test-proj"}\n')
    (tmp_path / "README.md").write_text("# Test Project\n")

    # nested dir
    sub = tmp_path / "src"
    sub.mkdir()
    (sub / "app.ts").write_text("export default {}\n")
    (sub / "style.css").write_text("body {}\n")

    # test dir (so has_tests triggers)
    tests = tmp_path / "tests"
    tests.mkdir()
    (tests / "test_main.py").write_text("def test_one(): pass\n")

    # .rector dir with state
    rector = tmp_path / ".rector"
    rector.mkdir()
    state = {
        "created": "2026-01-01T00:00:00",
        "task_history": [
            {"timestamp": "2026-01-01T00:00:00", "task": "init project",
             "mode": "code", "success": True, "details": "ok"}
        ],
        "conventions": {"indent": "4 spaces"},
        "gotchas": ["Windows line endings break linter"],
        "last_task": "init project",
        "session_count": 3,
    }
    (rector / "state.json").write_text(json.dumps(state))

    return tmp_path


@pytest.fixture
def empty_project(tmp_path):
    """Completely empty project directory. No files, no .rector."""
    return tmp_path


@pytest.fixture
def corrupted_state_project(tmp_path):
    """Project with corrupted JSON in .rector/state.json and habits.json."""
    rector = tmp_path / ".rector"
    rector.mkdir()
    (rector / "state.json").write_text("{this is not valid json!!")
    (rector / "habits.json").write_text("[[broken")
    return tmp_path


# ── sample data ─────────────────────────────────────────────

@pytest.fixture
def sample_classification_code():
    return {"mode": "code", "features": ["has_files"]}


@pytest.fixture
def sample_classification_write():
    return {"mode": "write", "features": []}


@pytest.fixture
def sample_classification_research():
    return {"mode": "research", "features": ["ambiguous"]}


@pytest.fixture
def sample_classification_analyze():
    return {"mode": "analyze", "features": ["multi_file", "debugging"]}


@pytest.fixture
def complex_classification():
    """Classification with enough features to trigger full pipeline."""
    return {"mode": "code", "features": ["multi_file", "debugging", "iterative"]}


@pytest.fixture
def sample_workspace():
    """Minimal workspace dict matching scanner.scan() output shape."""
    return {
        "tree": ["main.py", "utils.py", "tests/test_main.py"],
        "git": {
            "branch": "## main",
            "status_lines": [" M main.py"],
            "dirty_files": 1,
            "recent_commits": "abc1234 init",
        },
        "project_type": {
            "languages": ["python"],
            "frameworks": [],
            "has_tests": True,
            "build_system": "python",
            "test_command": "pytest",
        },
        "rector_state": None,
        "summary": "Project: test\nLanguages: python\nFiles: 3",
    }


@pytest.fixture
def fresh_stall_state():
    """Fresh stall detector state (phasic, momentum 0.5)."""
    import stall
    return stall.create()


@pytest.fixture
def stalled_state():
    """Stall detector in tonic mode with low momentum."""
    return {
        "mode": "tonic",
        "momentum": 0.1,
        "outcomes": [
            {"type": "test", "success": False, "details": "failed"} for _ in range(5)
        ],
        "retry_count": 4,
        "max_retries": 3,
        "strategy_history": ["retry", "retry", "retry"],
    }


@pytest.fixture
def empty_habits():
    return {"patterns": {}, "specialist_success": {}}


@pytest.fixture
def trained_habits():
    """Habits with enough data to produce biases."""
    return {
        "patterns": {
            "code|has_files": {
                "executor|planner": {"count": 5, "success": 4},
                "debugger|executor|planner": {"count": 3, "success": 3},
            },
            "write": {
                "executor|planner": {"count": 2, "success": 1},
            },
        },
        "specialist_success": {
            "planner": {"count": 10, "success": 8},
            "executor": {"count": 10, "success": 7},
            "debugger": {"count": 3, "success": 3},
        },
    }


SAMPLE_TASKS = {
    "code": "Fix the broken import in main.py and add a unit test for the add function",
    "write": "Write a blog post about language evolution in three sections",
    "research": "Find and compare the top 5 Python ORMs by performance benchmarks",
    "analyze": "Analyze the CSV dataset and produce a summary with visualizations",
    "ambiguous": "Can you help me with this?",
    "simple": "Add a docstring to utils.py",
}


@pytest.fixture
def task_code():
    return SAMPLE_TASKS["code"]


@pytest.fixture
def task_write():
    return SAMPLE_TASKS["write"]


@pytest.fixture
def task_research():
    return SAMPLE_TASKS["research"]


@pytest.fixture
def task_analyze():
    return SAMPLE_TASKS["analyze"]


@pytest.fixture
def task_simple():
    return SAMPLE_TASKS["simple"]
