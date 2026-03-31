"""
Router. Free layer, no API calls.

Integrates signals from scanner, classifier, stall detector,
habit tracker, and memory. Selects mode configuration: which
specialists fire, in what order, with what tools.

Poly's thalamus scored and selected midbrains.
Rector's router scores and selects specialists.

FAST PATH IS THE DEFAULT. The full pipeline (sensors + all specialists
+ integration tracks) is expensive. Most tasks should route through
classifier -> executor -> integrator. The full pipeline activates
only when complexity justifies the overhead.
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

# complexity signals that justify the full pipeline
_COMPLEX_FEATURES = {"multi_file", "debugging", "iterative", "ambiguous"}


def _compute_complexity(features, stall_state, workspace, memory_context):
    """
    Score task complexity 0.0-1.0. Higher = more pipeline stages warranted.

    The fast path is the default. Complexity must earn the full pipeline.
    """
    score = 0.0

    # feature-based complexity
    complex_count = len(_COMPLEX_FEATURES & set(features))
    score += complex_count * 0.2  # each complex feature adds 0.2

    # stall state: if we're stalling, we need more pipeline
    if stall_mod.is_stalled(stall_state):
        score += 0.3

    # workspace size: large projects need more careful routing
    file_count = workspace.get("summary", "").count("\n")
    if file_count > 50:
        score += 0.1
    if file_count > 200:
        score += 0.1

    # memory: if prior tasks on this project failed, be more careful
    if memory_context and "failed" in memory_context.lower():
        score += 0.1

    # greenfield is actually simpler (no existing code to navigate)
    if "greenfield" in features and complex_count == 0:
        score -= 0.1

    return max(0.0, min(1.0, score))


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
    - complexity: float (0.0-1.0)
    """
    mode = classification["mode"]
    features = classification["features"]
    config = MODE_CONFIGS[mode].copy()

    complexity = _compute_complexity(features, stall_state, workspace, memory_context)

    # --- FAST PATH (complexity < 0.3) ---
    # Most tasks land here. Classifier -> planner -> executor -> integrator.
    # No sensors, no tracks, no support specialists.
    if complexity < 0.3:
        specialists = ["planner", "executor"]
        tools = _assign_tools(specialists, config)
        model_tier = {spec: "sonnet" for spec in specialists}
        return {
            "mode": mode,
            "specialists": specialists,
            "tools": tools,
            "model_tier": model_tier,
            "parallel": [],
            "use_tracks": False,
            "use_fast_path": True,
            "quality_gate": config["quality_gate"],
            "complexity": complexity,
        }

    # --- STANDARD PATH (0.3 <= complexity < 0.6) ---
    # Primary specialists fire. Sensors active. No integration tracks.
    if complexity < 0.6:
        specialists = list(config["primary"])

        # activate support based on features
        if "debugging" in features:
            _add_support(specialists, config, "debugger")
        if "iterative" in features or "multi_file" in features:
            _add_support(specialists, config, "synthesizer")

        # habit biases
        _apply_habits(specialists, config, habit_data, mode, features)

        tools = _assign_tools(specialists, config)
        model_tier = {spec: "sonnet" for spec in specialists}
        parallel = _compute_parallel(specialists)

        return {
            "mode": mode,
            "specialists": specialists,
            "tools": tools,
            "model_tier": model_tier,
            "parallel": parallel,
            "use_tracks": False,
            "use_fast_path": False,
            "quality_gate": config["quality_gate"],
            "complexity": complexity,
        }

    # --- FULL PIPELINE (complexity >= 0.6) ---
    # Everything fires: sensors, all specialists, integration tracks.
    # This is the expensive path. Complexity earned it.
    specialists = list(config["primary"])

    # activate ALL support specialists
    for spec in config["support"]:
        if spec not in specialists:
            specialists.append(spec)

    # stall-driven adjustments
    if stall_mod.is_stalled(stall_state):
        recs = stall_mod.get_recommendations(stall_state)
        if "force_new_specialist" in recs:
            for spec in config["support"]:
                if spec not in specialists:
                    specialists.append(spec)
                    break

    # habit biases
    _apply_habits(specialists, config, habit_data, mode, features)

    # model tier: default sonnet, escalate on severe stall
    model_tier = {spec: "sonnet" for spec in specialists}
    if stall_mod.is_stalled(stall_state) and stall_state.get("momentum", 0.5) < 0.2:
        if "executor" in model_tier:
            model_tier["executor"] = "opus"
        if "planner" in model_tier:
            model_tier["planner"] = "opus"

    tools = _assign_tools(specialists, config)
    parallel = _compute_parallel(specialists)

    return {
        "mode": mode,
        "specialists": specialists,
        "tools": tools,
        "model_tier": model_tier,
        "parallel": parallel,
        "use_tracks": True,
        "use_fast_path": False,
        "quality_gate": config["quality_gate"],
        "complexity": complexity,
    }


def _add_support(specialists, config, name):
    if name in config["support"] and name not in specialists:
        specialists.append(name)


def _apply_habits(specialists, config, habit_data, mode, features):
    bias = habits_mod.get_bias(habit_data, mode, features)
    for spec, score in bias.items():
        if score > 0.3 and spec in config["support"] and spec not in specialists:
            specialists.append(spec)


def _assign_tools(specialists, config):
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
            tools[spec] = read_only + ["Bash"]
        else:
            tools[spec] = read_only
    return tools


def _compute_parallel(specialists):
    parallel = []
    if "researcher" in specialists and "executor" in specialists:
        parallel = ["researcher"]
    return parallel
