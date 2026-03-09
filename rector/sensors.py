"""
Sensors. Haiku calls, always-on workspace perception.

Five sensors that perceive the workspace and task state,
producing comma-separated tags. Same pattern as Poly's
faculties but oriented toward task execution, not conversation.
"""

from concurrent.futures import ThreadPoolExecutor, as_completed
from client import call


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


def run_sensors(task_description, workspace_summary, specialist_outputs=""):
    """
    Fire all sensors in parallel. Returns dict of sensor_name -> tags.
    """
    # keep context short so Haiku stays in tag-output mode
    ws_short = workspace_summary[:500] if len(workspace_summary) > 500 else workspace_summary
    context = f"TASK: {task_description}\n\nWORKSPACE:\n{ws_short}"
    if specialist_outputs:
        context += f"\n\nCURRENT WORK:\n{specialist_outputs[:1000]}"

    results = {}

    with ThreadPoolExecutor(max_workers=5) as pool:
        futures = {}
        for name, sensor in SENSORS.items():
            futures[pool.submit(
                call, "haiku", sensor["prompt"], context, max_tokens=30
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
