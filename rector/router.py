"""
Router. Free layer, no API calls.

Integrates signals from scanner, classifier, stall detector,
habit tracker, and memory. Selects mode configuration: which
specialists fire, in what order, with what tools.

Poly's thalamus scored and selected midbrains.
Rector's router scores and selects specialists.
"""

import stall as stall_mod
import habits as habits_mod


# default specialist configurations per mode
MODE_CONFIGS = {
    "code": {
        "primary": ["planner", "executor", "critic"],
        "support": ["researcher", "debugger"],
        "executor_tools": ["Read", "Edit", "Write", "Bash", "Glob", "Grep"],
        "quality_gate": "tests_pass",
    },
    "write": {
        "primary": ["planner", "executor", "critic"],
        "support": ["researcher", "synthesizer"],
        "executor_tools": ["Read", "Edit", "Write", "Glob", "Grep"],
        "quality_gate": "voice_and_coherence",
    },
    "research": {
        "primary": ["planner", "researcher", "synthesizer", "critic"],
        "support": ["executor"],
        "executor_tools": ["Read", "Write", "Glob", "Grep", "WebSearch", "WebFetch"],
        "quality_gate": "sources_verified",
    },
    "analyze": {
        "primary": ["planner", "researcher", "executor", "critic"],
        "support": ["debugger", "synthesizer"],
        "executor_tools": ["Read", "Edit", "Write", "Bash", "Glob", "Grep"],
        "quality_gate": "results_valid",
    },
}


def route(classification, workspace, stall_state, habit_data, memory_context):
    """
    Determine the execution plan for this turn.

    Returns dict with:
    - mode: str
    - specialists: list of specialist names to fire (ordered)
    - tools: dict of specialist_name -> list of tool names
    - model_tier: dict of specialist_name -> "haiku"/"sonnet"/"opus"
    - parallel: list of specialist names that can run in parallel
    - use_tracks: bool (whether to use integration tracks)
    - use_fast_path: bool (skip sensors and tracks for simple tasks)
    """
    mode = classification["mode"]
    features = classification["features"]
    config = MODE_CONFIGS[mode].copy()

    # start with primary specialists
    specialists = list(config["primary"])

    # activate support specialists based on features and stall state
    if "debugging" in features or stall_mod.is_stalled(stall_state):
        if "debugger" in config["support"] and "debugger" not in specialists:
            specialists.append("debugger")

    if "iterative" in features or "multi_file" in features:
        if "synthesizer" in config["support"] and "synthesizer" not in specialists:
            specialists.append("synthesizer")

    # habit biases: boost specialists that worked before
    bias = habits_mod.get_bias(habit_data, mode, features)
    for spec, score in bias.items():
        if score > 0.3 and spec in config["support"] and spec not in specialists:
            specialists.append(spec)

    # stall-driven adjustments
    if stall_mod.is_stalled(stall_state):
        recs = stall_mod.get_recommendations(stall_state)
        if "force_new_specialist" in recs:
            for spec in config["support"]:
                if spec not in specialists:
                    specialists.append(spec)
                    break

    # model tier: default sonnet, escalate on stall
    model_tier = {spec: "sonnet" for spec in specialists}
    if stall_mod.is_stalled(stall_state) and stall_state.get("momentum", 0.5) < 0.2:
        # escalate executor and planner to opus
        if "executor" in model_tier:
            model_tier["executor"] = "opus"
        if "planner" in model_tier:
            model_tier["planner"] = "opus"

    # tools: executor gets mode-specific tools, others get read-only
    read_only = ["Read", "Glob", "Grep"]
    tools = {}
    for spec in specialists:
        if spec == "executor":
            tools[spec] = config["executor_tools"]
        elif spec == "researcher":
            tools[spec] = read_only + ["WebSearch", "WebFetch"]
        elif spec == "debugger":
            tools[spec] = read_only + ["Bash"]
        elif spec == "critic":
            tools[spec] = read_only + ["Bash"]  # can run tests
        else:
            tools[spec] = read_only

    # parallelism: researcher can run alongside executor
    parallel = []
    if "researcher" in specialists and "executor" in specialists:
        parallel = ["researcher"]

    # fast path: skip sensors and tracks for simple, confident tasks
    is_simple = (
        len(features) <= 1
        and "ambiguous" not in features
        and not stall_mod.is_stalled(stall_state)
        and stall_state.get("momentum", 0.5) > 0.6
    )

    use_tracks = not is_simple
    use_fast_path = is_simple

    return {
        "mode": mode,
        "specialists": specialists,
        "tools": tools,
        "model_tier": model_tier,
        "parallel": parallel,
        "use_tracks": use_tracks,
        "use_fast_path": use_fast_path,
        "quality_gate": config["quality_gate"],
    }
