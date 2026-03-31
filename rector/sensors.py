"""
Sensors. Haiku calls, always-on workspace perception.

Five sensors that perceive the workspace and task state,
producing comma-separated tags. Same pattern as Poly's
faculties but oriented toward task execution, not conversation.

Each sensor is task-aware: it receives mode-specific runtime
context (error logs, executor output, file lists, etc.) so it
can perceive actual project state, not just a truncated summary.
"""

from concurrent.futures import ThreadPoolExecutor, as_completed
from client import call
from specialists import SENSOR_TIMEOUT


SENSORS = {
    "scope": {
        "prompt": (
            "OUTPUT ONLY comma-separated tags. NO sentences.\n"
            "Assess task scope relative to what was asked.\n"
            "Tags from: contained, growing, under-specified, multi-step, "
            "needs-clarification, single-file, multi-file, greenfield, modification\n"
            "Example: contained, single-file, modification"
        ),
    },
    "errors": {
        "prompt": (
            "OUTPUT ONLY comma-separated tags. NO sentences.\n"
            "Identify errors or problems in the current state.\n"
            "Tags from: clean, syntax-error, type-mismatch, test-failure, "
            "import-missing, runtime-error, logic-error, style-violation, "
            "build-failure, no-errors-detected\n"
            "Example: test-failure, import-missing"
        ),
    },
    "quality": {
        "prompt": (
            "OUTPUT ONLY comma-separated tags. NO sentences.\n"
            "Assess output quality against the task requirements.\n"
            "Tags from: meets-spec, under-spec, over-engineered, "
            "tests-passing, untested, voice-consistent, voice-drift, "
            "coherent, repetitive, sources-verified, claim-unsupported, "
            "statistically-valid, incomplete, complete\n"
            "Example: meets-spec, tests-passing, complete"
        ),
    },
    "dependencies": {
        "prompt": (
            "OUTPUT ONLY comma-separated tags. NO sentences.\n"
            "Identify execution dependencies and order constraints.\n"
            "Tags from: independent, blocked-by-tests, blocked-by-build, "
            "prerequisite-missing, parallelizable, sequential-required, "
            "external-dependency, self-contained\n"
            "Example: self-contained, parallelizable"
        ),
    },
    "relevance": {
        "prompt": (
            "OUTPUT ONLY comma-separated tags. NO sentences.\n"
            "Is the current work on-task?\n"
            "Tags from: on-task, tangent, over-engineering, under-scoped, "
            "scope-creep, addressing-root-cause, addressing-symptom, "
            "productive, spinning\n"
            "Example: on-task, productive"
        ),
    },
}


def _build_sensor_context(sensor_name, task_description, workspace_summary,
                          specialist_outputs, context):
    """
    Build sensor-specific context string. Each sensor gets the base
    context plus additional information relevant to its specialty.

    context dict keys (all optional):
        error_output    - stderr/test failures from previous runs
        test_results    - test runner output
        executor_output - the executor specialist's output
        file_list       - files from scanner
        task_decomposition - planner's breakdown
        scanner_results - full scanner dict
        mode            - current mode (code/write/research/analyze)
    """
    ctx = context or {}

    # base context: task + workspace (2000 char minimum, not 500)
    ws_short = workspace_summary[:2000] if len(workspace_summary) > 2000 else workspace_summary
    parts = [f"TASK: {task_description}", f"\nWORKSPACE:\n{ws_short}"]

    if specialist_outputs:
        parts.append(f"\nCURRENT WORK:\n{specialist_outputs[:1500]}")

    # sensor-specific context enrichment
    if sensor_name == "errors":
        # error sensor needs actual error output and test results
        if ctx.get("error_output"):
            parts.append(f"\nERROR OUTPUT:\n{ctx['error_output'][:1500]}")
        if ctx.get("test_results"):
            parts.append(f"\nTEST RESULTS:\n{ctx['test_results'][:1500]}")

    elif sensor_name == "quality":
        # quality sensor needs executor output and mode-specific criteria
        if ctx.get("executor_output"):
            parts.append(f"\nEXECUTOR OUTPUT:\n{ctx['executor_output'][:2000]}")
        mode = ctx.get("mode", "")
        if mode == "code":
            parts.append("\nQUALITY CRITERIA: tests pass, no lint errors, minimal changes, correct logic")
        elif mode == "write":
            parts.append("\nQUALITY CRITERIA: voice consistent, coherent structure, factual accuracy, meets length")
        elif mode == "research":
            parts.append("\nQUALITY CRITERIA: citations verified, sources credible, synthesis coherent")
        elif mode == "analyze":
            parts.append("\nQUALITY CRITERIA: code runs clean, methodology sound, results reproducible")

    elif sensor_name == "scope":
        # scope sensor needs task description + file list from scanner
        if ctx.get("file_list"):
            file_preview = "\n".join(ctx["file_list"][:50])
            parts.append(f"\nPROJECT FILES:\n{file_preview}")

    elif sensor_name == "dependencies":
        # dependency sensor needs planner's task decomposition
        if ctx.get("task_decomposition"):
            parts.append(f"\nTASK DECOMPOSITION:\n{ctx['task_decomposition'][:1500]}")

    elif sensor_name == "relevance":
        # relevance sensor needs original task + current specialist output
        if ctx.get("executor_output"):
            parts.append(f"\nCURRENT SPECIALIST OUTPUT:\n{ctx['executor_output'][:2000]}")

    return "\n".join(parts)


def run_sensors(task_description, workspace_summary, specialist_outputs="",
                context=None):
    """
    Fire all sensors in parallel. Returns dict of sensor_name -> tags.

    context: optional dict of runtime context for sensor enrichment.
        Keys: error_output, test_results, executor_output, file_list,
              task_decomposition, scanner_results, mode
    """
    ctx = context or {}
    results = {}

    with ThreadPoolExecutor(max_workers=5) as pool:
        futures = {}
        for name, sensor in SENSORS.items():
            sensor_context = _build_sensor_context(
                name, task_description, workspace_summary,
                specialist_outputs, ctx,
            )
            futures[pool.submit(
                call, "haiku", sensor["prompt"], sensor_context,
                max_tokens=30, timeout=SENSOR_TIMEOUT,
            )] = name

        for future in as_completed(futures):
            name = futures[future]
            try:
                raw = future.result()
                tags = [t.strip() for t in raw.split(",") if t.strip()]
                results[name] = tags
            except Exception:
                results[name] = ["sensor-error"]

    return results


def format_sensor_output(sensor_results):
    """Format sensor tags for prompt injection."""
    lines = []
    for name, tags in sensor_results.items():
        lines.append(f"[{name}] {', '.join(tags)}")
    return "\n".join(lines)


def has_errors(sensor_results):
    """Check if error sensor detected problems."""
    error_tags = sensor_results.get("errors", [])
    clean_tags = {"clean", "no-errors-detected", "sensor-error"}
    return bool(set(error_tags) - clean_tags)


def is_on_task(sensor_results):
    """Check if relevance sensor says we're on track."""
    rel_tags = sensor_results.get("relevance", [])
    bad_tags = {"tangent", "over-engineering", "scope-creep", "spinning"}
    return not bool(set(rel_tags) & bad_tags)
