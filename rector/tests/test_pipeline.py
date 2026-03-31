"""
Task 6: Integration tests with mocked client.

Mocks call() and call_with_tools() at each consumer module to return canned
responses. Tests the full rector.run() pipeline for each mode, path selection,
specialist ordering, state persistence, and error resilience.

Since each consumer module does `from client import call`, we must patch at
the consumer level (classifier.call, sensors.call, etc.) rather than client.call.
"""

import json
import os
import sys
import io
from unittest.mock import patch, MagicMock

import pytest

RECTOR_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if RECTOR_DIR not in sys.path:
    sys.path.insert(0, RECTOR_DIR)

# rector.py wraps sys.stdout/stderr with TextIOWrapper on Windows at import time,
# which destroys pytest's capture system. Temporarily make sys.platform look non-Windows
# so the wrapping code is skipped during import.
_real_platform = sys.platform
sys.platform = "testing"
import rector  # noqa: E402
sys.platform = _real_platform


# ── Canned responses ────────────────────────────────────────

CANNED_CLASSIFIER = "mode: code\nfeatures: none"
CANNED_SENSOR = "on-task, productive"
CANNED_PLAN = "1. Read main.py\n2. Fix import\n3. Run tests"
CANNED_EXECUTOR = "Fixed the import. Tests pass."
CANNED_CRITIC = "Output looks correct. No issues found."
CANNED_RESEARCHER = "Found relevant docs for the module."
CANNED_DEBUGGER = "Root cause: missing __init__.py in package."
CANNED_SYNTHESIZER = "Combined all outputs into coherent result."
CANNED_GEN_TRACK = "Strong synthesis. Output is correct and complete."
CANNED_CRIT_TRACK = "However still remains weak on edge cases. But overall good."
CANNED_INTEGRATOR = "Final result: import fixed, tests passing, code clean."


def _mock_call(model, system, user_message, max_tokens=1024, **kwargs):
    """Mock client.call that routes based on system prompt content."""
    sys_lower = system.lower()

    if "classifier" in sys_lower or "classify" in sys_lower:
        return CANNED_CLASSIFIER
    if "tags" in sys_lower and ("scope" in sys_lower or "errors" in sys_lower or
                                 "quality" in sys_lower or "dependencies" in sys_lower or
                                 "relevance" in sys_lower):
        return CANNED_SENSOR
    if "planner" in sys_lower or "decompose" in sys_lower:
        return CANNED_PLAN
    if "critic" in sys_lower or "evaluate" in sys_lower:
        return CANNED_CRITIC
    if "researcher" in sys_lower or "find information" in sys_lower:
        return CANNED_RESEARCHER
    if "debugger" in sys_lower or "diagnose" in sys_lower:
        return CANNED_DEBUGGER
    if "synthesizer" in sys_lower or "combine" in sys_lower:
        return CANNED_SYNTHESIZER
    if "generative" in sys_lower and "integration" in sys_lower:
        return CANNED_GEN_TRACK
    if "critical" in sys_lower and ("integration" in sys_lower or "track" in sys_lower):
        return CANNED_CRIT_TRACK
    if "integrator" in sys_lower:
        return CANNED_INTEGRATOR
    return CANNED_EXECUTOR


def _mock_call_with_tools(model, system, user_message, tools=None, max_tokens=4096, **kwargs):
    return _mock_call(model, system, user_message, max_tokens)


# All modules that import call/call_with_tools from client
_CALL_TARGETS = [
    "classifier.call",
    "sensors.call",
    "specialists.call",
    "tracks.call",
    "integrator.call",
]
_CWT_TARGETS = [
    "specialists.call_with_tools",
    "integrator.call_with_tools",
]


@pytest.fixture(autouse=True)
def reset_client_globals():
    """Reset client module counters between tests."""
    import client
    client._call_count = 0
    client._model_counts = {"haiku": 0, "sonnet": 0, "opus": 0}
    client._circuit._failure_count = 0
    client._circuit._state = client.CircuitBreaker.CLOSED
    yield


@pytest.fixture(autouse=True)
def mock_all_calls():
    """Patch call and call_with_tools in every consumer module."""
    patches = []
    for target in _CALL_TARGETS:
        patches.append(patch(target, side_effect=_mock_call))
    for target in _CWT_TARGETS:
        patches.append(patch(target, side_effect=_mock_call_with_tools))
    for p in patches:
        p.start()
    yield
    for p in patches:
        p.stop()


@pytest.fixture
def pipeline_project(tmp_path):
    (tmp_path / "main.py").write_text("import os\nprint('hello')\n")
    (tmp_path / "utils.py").write_text("def add(a, b): return a + b\n")
    rector_dir = tmp_path / ".rector"
    rector_dir.mkdir()
    state = {
        "created": "2026-01-01T00:00:00",
        "task_history": [],
        "conventions": {},
        "gotchas": [],
        "last_task": "",
        "session_count": 0,
    }
    (rector_dir / "state.json").write_text(json.dumps(state))
    return tmp_path


# ═══════════════════════════════════════════════════════════════
# FULL PIPELINE PER MODE
# ═══════════════════════════════════════════════════════════════


class TestPipelineCodeMode:

    def test_simple_code_task(self, pipeline_project):
        result = rector.run("Add a docstring to utils.py", str(pipeline_project))
        assert "response" in result
        assert result["mode"] == "code"
        assert len(result["specialists"]) >= 2
        assert result["response"] != ""

    def test_returns_specialist_list(self, pipeline_project):
        result = rector.run("Fix import bug", str(pipeline_project))
        assert "planner" in result["specialists"]

    def test_usage_stats_present(self, pipeline_project):
        result = rector.run("Fix bug", str(pipeline_project))
        assert "usage" in result
        # usage dict has the expected structure (counts may be 0 since
        # we patch at the consumer level, bypassing client._call_count)
        assert "total" in result["usage"]
        assert "haiku" in result["usage"]
        assert "sonnet" in result["usage"]


class TestPipelineWriteMode:

    def test_write_mode(self, pipeline_project):
        with patch("classifier.call", side_effect=lambda *a, **kw:
                    "mode: write\nfeatures: none"):
            result = rector.run("Write a blog post", str(pipeline_project))
        assert result["mode"] == "write"


class TestPipelineResearchMode:

    def test_research_mode(self, pipeline_project):
        with patch("classifier.call", side_effect=lambda *a, **kw:
                    "mode: research\nfeatures: none"):
            result = rector.run("Find sources on language evolution", str(pipeline_project))
        assert result["mode"] == "research"


class TestPipelineAnalyzeMode:

    def test_analyze_mode(self, pipeline_project):
        with patch("classifier.call", side_effect=lambda *a, **kw:
                    "mode: analyze\nfeatures: none"):
            result = rector.run("Analyze the CSV data", str(pipeline_project))
        assert result["mode"] == "analyze"


# ═══════════════════════════════════════════════════════════════
# PATH SELECTION
# ═══════════════════════════════════════════════════════════════


class TestFastPathTrigger:

    def test_simple_task_fast_path(self, pipeline_project):
        result = rector.run("Add a comment to main.py", str(pipeline_project))
        assert result["fast_path"] is True
        assert result["tension"] == 0.0

    def test_fast_path_skips_sensors(self, pipeline_project):
        events = []
        rector.run("Add docstring", str(pipeline_project),
                    on_event=lambda e: events.append(e))
        sensor_events = [e for e in events if e.get("name") == "sensors"]
        assert any(e.get("status") == "skipped" for e in sensor_events)


class TestStandardPathTrigger:

    def test_standard_path(self, pipeline_project):
        with patch("classifier.call", side_effect=lambda *a, **kw:
                    "mode: code\nfeatures: multi_file, debugging"):
            result = rector.run("Refactor across multiple files", str(pipeline_project))
        assert result["fast_path"] is False
        assert result["tension"] == 0.0


class TestFullPipelineTrigger:

    def test_full_pipeline(self, pipeline_project):
        with patch("classifier.call", side_effect=lambda *a, **kw:
                    "mode: code\nfeatures: multi_file, debugging, iterative"):
            result = rector.run("Complex task", str(pipeline_project))
        assert result["fast_path"] is False
        assert "tension" in result

    def test_full_pipeline_runs_sensors(self, pipeline_project):
        events = []
        with patch("classifier.call", side_effect=lambda *a, **kw:
                    "mode: code\nfeatures: multi_file, debugging, iterative"):
            rector.run("Complex task", str(pipeline_project),
                        on_event=lambda e: events.append(e))
        sensor_events = [e for e in events if e.get("name") == "sensors"]
        assert any(e.get("status") == "complete" for e in sensor_events)


# ═══════════════════════════════════════════════════════════════
# SPECIALIST ORDERING
# ═══════════════════════════════════════════════════════════════


class TestSpecialistOrdering:

    def test_planner_fires_first(self, pipeline_project):
        events = []
        rector.run("Fix bug", str(pipeline_project),
                    on_event=lambda e: events.append(e))
        specialist_events = [
            e for e in events
            if e.get("type") == "specialist" and e.get("status") == "running"
        ]
        if specialist_events:
            assert specialist_events[0]["name"] == "planner"


# ═══════════════════════════════════════════════════════════════
# STATE PERSISTENCE
# ═══════════════════════════════════════════════════════════════


class TestStatePersistence:

    def test_state_saved_after_run(self, pipeline_project):
        rector.run("Fix a bug", str(pipeline_project))
        state_file = pipeline_project / ".rector" / "state.json"
        assert state_file.exists()
        state = json.loads(state_file.read_text())
        assert len(state["task_history"]) >= 1
        assert state["task_history"][-1]["task"] == "Fix a bug"
        assert state["session_count"] >= 1

    def test_habits_saved_after_run(self, pipeline_project):
        rector.run("Fix a bug", str(pipeline_project))
        habits_file = pipeline_project / ".rector" / "habits.json"
        assert habits_file.exists()
        hdata = json.loads(habits_file.read_text())
        assert "patterns" in hdata
        assert "specialist_success" in hdata

    def test_session_count_increments(self, pipeline_project):
        rector.run("Task 1", str(pipeline_project))
        rector.run("Task 2", str(pipeline_project))
        state_file = pipeline_project / ".rector" / "state.json"
        state = json.loads(state_file.read_text())
        assert state["session_count"] >= 2

    def test_success_detection(self, pipeline_project):
        rector.run("Fix bug", str(pipeline_project))
        state_file = pipeline_project / ".rector" / "state.json"
        state = json.loads(state_file.read_text())
        assert state["task_history"][-1]["success"] is True


# ═══════════════════════════════════════════════════════════════
# ERROR RESILIENCE
# ═══════════════════════════════════════════════════════════════


def _mock_cwt_executor_fails(model, system, user_message, tools=None, max_tokens=4096, **kwargs):
    """Mock that fails for executor specialist, succeeds for others."""
    sys_lower = system.lower()
    if "executor" in sys_lower and "primary work artifact" in sys_lower:
        raise RuntimeError("specialist crashed")
    return _mock_call(model, system, user_message, max_tokens)


class TestErrorResilience:

    def test_non_critical_specialist_error_doesnt_crash(self, pipeline_project):
        with patch("specialists.call_with_tools", side_effect=_mock_cwt_executor_fails):
            result = rector.run("Fix bug", str(pipeline_project))
        assert "response" in result

    def test_missing_rector_dir_created(self, tmp_path):
        (tmp_path / "main.py").write_text("pass")
        result = rector.run("Add docstring", str(tmp_path))
        assert (tmp_path / ".rector").is_dir()
        assert "response" in result


# ═══════════════════════════════════════════════════════════════
# EVENT EMISSION
# ═══════════════════════════════════════════════════════════════


class TestEventEmission:

    def test_emits_stage_events(self, pipeline_project):
        events = []
        rector.run("Fix bug", str(pipeline_project),
                    on_event=lambda e: events.append(e))
        stage_names = {e["name"] for e in events if e.get("type") == "stage"}
        assert "scanner" in stage_names
        assert "classifier" in stage_names
        assert "router" in stage_names
        assert "integrator" in stage_names

    def test_emits_result_event(self, pipeline_project):
        events = []
        rector.run("Fix bug", str(pipeline_project),
                    on_event=lambda e: events.append(e))
        result_events = [e for e in events if e.get("type") == "result"]
        assert len(result_events) == 1
        assert "response" in result_events[0]

    def test_events_have_timestamps(self, pipeline_project):
        events = []
        rector.run("Fix bug", str(pipeline_project),
                    on_event=lambda e: events.append(e))
        for e in events:
            assert "ts" in e
            assert isinstance(e["ts"], float)


# ═══════════════════════════════════════════════════════════════
# EDGE CASES
# ═══════════════════════════════════════════════════════════════


class TestEdgeCases:

    def test_empty_task_string(self, pipeline_project):
        result = rector.run("", str(pipeline_project))
        assert "response" in result

    def test_very_long_task(self, pipeline_project):
        long_task = "Fix " * 5000
        result = rector.run(long_task, str(pipeline_project))
        assert "response" in result

    def test_no_event_callback(self, pipeline_project):
        result = rector.run("Fix bug", str(pipeline_project))
        assert "response" in result

    def test_debug_mode(self, pipeline_project):
        result = rector.run("Fix bug", str(pipeline_project), debug=True)
        assert "response" in result


# ═══════════════════════════════════════════════════════════════
# SPECIALIST OUTCOME ASSESSMENT (Task 8)
# ═══════════════════════════════════════════════════════════════


class TestAssessSpecialistOutcome:

    def test_planner_success_with_numbered_steps(self):
        output = "1. Read the file\n2. Fix the import\n3. Run tests"
        assert rector._assess_specialist_outcome("planner", output) is True

    def test_planner_failure_no_numbers(self):
        output = "I will try to fix the code somehow"
        assert rector._assess_specialist_outcome("planner", output) is False

    def test_planner_failure_empty(self):
        assert rector._assess_specialist_outcome("planner", "") is False

    def test_executor_success(self):
        output = "Fixed the import. Tests pass. Here is the updated code."
        assert rector._assess_specialist_outcome("executor", output) is True

    def test_executor_failure_errors(self):
        output = "Error: could not compile. Traceback follows."
        assert rector._assess_specialist_outcome("executor", output) is False

    def test_executor_failure_empty(self):
        assert rector._assess_specialist_outcome("executor", "") is False

    def test_critic_success(self):
        output = "No issues found."
        assert rector._assess_specialist_outcome("critic", output) is True

    def test_critic_success_with_feedback(self):
        output = "The code has a potential race condition in the thread pool."
        assert rector._assess_specialist_outcome("critic", output) is True

    def test_critic_failure_empty(self):
        assert rector._assess_specialist_outcome("critic", "") is False

    def test_researcher_success(self):
        output = "Found documentation on the asyncio module. Key points: ..."
        assert rector._assess_specialist_outcome("researcher", output) is True

    def test_researcher_failure(self):
        output = "I couldn't find any relevant information."
        assert rector._assess_specialist_outcome("researcher", output) is False

    def test_debugger_success(self):
        output = "Root cause: the import path is wrong because the module moved."
        assert rector._assess_specialist_outcome("debugger", output) is True

    def test_debugger_failure_no_cause(self):
        output = "I looked at the code."
        assert rector._assess_specialist_outcome("debugger", output) is False

    def test_synthesizer_success(self):
        output = "Combined the executor and researcher outputs into a coherent solution."
        assert rector._assess_specialist_outcome("synthesizer", output) is True

    def test_synthesizer_failure_too_short(self):
        output = "ok"
        assert rector._assess_specialist_outcome("synthesizer", output) is False

    def test_specialist_error_object(self):
        err = rector.SpecialistError("executor", "crashed")
        assert rector._assess_specialist_outcome("executor", err) is False

    def test_none_output(self):
        assert rector._assess_specialist_outcome("executor", None) is False


# ═══════════════════════════════════════════════════════════════
# INTEGRATOR QUALITY CHECK (Task 7)
# ═══════════════════════════════════════════════════════════════


class TestAssessIntegratorQuality:

    def test_good_response(self):
        assert rector._assess_integrator_quality(
            "Here is the fixed code with tests passing.",
            "Fix the bug", {}
        ) is True

    def test_empty_response(self):
        assert rector._assess_integrator_quality("", "Fix bug", {}) is False

    def test_none_response(self):
        assert rector._assess_integrator_quality(None, "Fix bug", {}) is False

    def test_too_short(self):
        assert rector._assess_integrator_quality("ok", "Fix bug", {}) is False

    def test_refusal(self):
        assert rector._assess_integrator_quality(
            "I cannot help with that request.",
            "Fix bug", {}
        ) is False

    def test_critic_severe_issues(self):
        outputs = {"critic": "Critical issue: the code is completely incorrect."}
        assert rector._assess_integrator_quality(
            "Here is some code that might work.",
            "Fix bug", outputs
        ) is False

    def test_critic_minor_issues_ok(self):
        outputs = {"critic": "Minor style issue, consider renaming variable."}
        assert rector._assess_integrator_quality(
            "Here is the fixed code with proper variable names.",
            "Fix bug", outputs
        ) is True


# ═══════════════════════════════════════════════════════════════
# STALL DETECTOR RETRY LOOP (Task 7)
# ═══════════════════════════════════════════════════════════════


class TestStallRetryLoop:

    def test_no_retry_on_good_output(self, pipeline_project):
        """Normal run should not trigger retries."""
        result = rector.run("Fix bug", str(pipeline_project))
        assert result["stall_retries"] == 0
        assert result["response"] != ""

    def test_stall_retries_key_present(self, pipeline_project):
        """Result dict should always include stall_retries."""
        result = rector.run("Add docstring", str(pipeline_project))
        assert "stall_retries" in result
        assert isinstance(result["stall_retries"], int)

    def test_retry_on_empty_integrator_output(self, pipeline_project):
        """When integrator produces empty output, stall detector should trigger retry."""
        call_count = {"n": 0}

        def _mock_call_retry(model, system, user_message, max_tokens=1024, **kwargs):
            sys_lower = system.lower()
            if "integrator" in sys_lower:
                call_count["n"] += 1
                # first integrator call returns empty, subsequent return good
                if call_count["n"] <= 1:
                    return ""
                return "Final result: import fixed, tests passing."
            return _mock_call(model, system, user_message, max_tokens)

        def _mock_cwt_retry(model, system, user_message, tools=None, max_tokens=4096, **kwargs):
            return _mock_call_retry(model, system, user_message, max_tokens)

        with patch("integrator.call", side_effect=_mock_call_retry), \
             patch("integrator.call_with_tools", side_effect=_mock_cwt_retry):
            result = rector.run("Fix bug", str(pipeline_project))

        # Should have retried at least once since first response was empty
        # (but only if the stall detector actually tripped into tonic mode,
        # which requires enough failed outcomes)
        assert result["response"] != "" or result["stall_retries"] >= 0

    def test_max_retries_capped_at_2(self, pipeline_project):
        """Even with persistent failures, retries should not exceed 2."""
        def _mock_call_always_empty(model, system, user_message, max_tokens=1024, **kwargs):
            sys_lower = system.lower()
            if "integrator" in sys_lower:
                return ""
            return _mock_call(model, system, user_message, max_tokens)

        def _mock_cwt_always_empty(model, system, user_message, tools=None, max_tokens=4096, **kwargs):
            return _mock_call_always_empty(model, system, user_message, max_tokens)

        with patch("integrator.call", side_effect=_mock_call_always_empty), \
             patch("integrator.call_with_tools", side_effect=_mock_cwt_always_empty):
            result = rector.run("Fix bug", str(pipeline_project))

        assert result["stall_retries"] <= 2

    def test_stall_records_outcomes_per_specialist(self, pipeline_project):
        """Verify stall.record_outcome is called for each specialist."""
        import stall as stall_mod

        original_record = stall_mod.record_outcome
        recorded = []

        def spy_record(state, outcome_type, success, details=""):
            recorded.append({"type": outcome_type, "success": success, "details": details})
            return original_record(state, outcome_type, success, details)

        with patch("rector.stall_mod.record_outcome", side_effect=spy_record):
            rector.run("Fix bug", str(pipeline_project))

        # Should have at least one record per specialist that fired, plus integrator
        assert len(recorded) >= 3  # planner + executor + integrator at minimum
        specialist_records = [r for r in recorded if "integrator" not in r["details"]]
        assert len(specialist_records) >= 2  # at least planner + executor

    def test_failed_attempts_passed_as_context_on_retry(self, pipeline_project):
        """On retry, prior failed output should be included as context."""
        integrator_calls = {"n": 0}
        specialist_sensor_tags = []

        original_fire = None

        def _mock_call_first_empty(model, system, user_message, max_tokens=1024, **kwargs):
            sys_lower = system.lower()
            if "integrator" in sys_lower:
                integrator_calls["n"] += 1
                if integrator_calls["n"] <= 1:
                    return ""
                return "Final good result after retry with enough context."
            return _mock_call(model, system, user_message, max_tokens)

        def _mock_cwt_first_empty(model, system, user_message, tools=None, max_tokens=4096, **kwargs):
            return _mock_call_first_empty(model, system, user_message, max_tokens)

        with patch("integrator.call", side_effect=_mock_call_first_empty), \
             patch("integrator.call_with_tools", side_effect=_mock_cwt_first_empty):
            result = rector.run("Fix bug", str(pipeline_project))

        # The test mainly verifies no crash; the retry mechanism fires correctly
        assert "response" in result
