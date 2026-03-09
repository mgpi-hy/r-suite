"""
Stall Detector. Free layer, no API calls.

Tracks the exploit/explore tradeoff. Maps to the locus coeruleus-
norepinephrine system: phasic mode (stay deep) vs tonic mode
(current approach failing, broaden search).

Monitors a rolling window of outcomes. When progress stalls,
triggers strategy changes: force-activate new specialists,
escalate models, or surface the stall to the user.
"""


def create():
    """Create a fresh stall detector state."""
    return {
        "mode": "phasic",       # phasic (exploit) or tonic (explore)
        "momentum": 0.5,        # 0.0 = stalled, 1.0 = flowing
        "outcomes": [],         # rolling window of recent outcomes
        "retry_count": 0,       # consecutive retries on same approach
        "max_retries": 3,       # threshold before tonic mode
        "strategy_history": [], # what approaches have been tried
    }


def record_outcome(state, outcome_type, success, details=""):
    """
    Record a task outcome. Adjusts momentum and mode.

    outcome_type: "test", "execution", "search", "draft", "analysis"
    success: bool
    details: optional string with specifics
    """
    entry = {
        "type": outcome_type,
        "success": success,
        "details": details[:200],
    }
    state["outcomes"].append(entry)
    # keep last 10
    state["outcomes"] = state["outcomes"][-10:]

    if success:
        state["momentum"] = min(1.0, state["momentum"] + 0.2)
        state["retry_count"] = 0
    else:
        state["momentum"] = max(0.0, state["momentum"] - 0.15)
        state["retry_count"] += 1

    # mode transition
    if state["retry_count"] >= state["max_retries"]:
        state["mode"] = "tonic"
    elif state["momentum"] > 0.6:
        state["mode"] = "phasic"

    return state


def record_strategy(state, strategy_name):
    """Record that a strategy was attempted."""
    state["strategy_history"].append(strategy_name)
    # keep last 10
    state["strategy_history"] = state["strategy_history"][-10:]
    return state


def is_stalled(state):
    """Check if the system is in tonic (stalled) mode."""
    return state["mode"] == "tonic"


def get_recommendations(state):
    """
    When stalled, recommend actions.
    Returns list of recommendation strings.
    """
    recs = []

    if state["retry_count"] >= state["max_retries"]:
        recs.append("abandon_current_approach")

    # check if same strategy keeps being tried
    recent = state["strategy_history"][-3:]
    if len(recent) >= 3 and len(set(recent)) == 1:
        recs.append("try_different_strategy")

    # check recent outcomes for patterns
    recent_outcomes = state["outcomes"][-5:]
    if recent_outcomes:
        failure_types = [o["type"] for o in recent_outcomes if not o["success"]]
        if len(set(failure_types)) == 1 and len(failure_types) >= 3:
            recs.append(f"persistent_failure_in:{failure_types[0]}")

    if state["momentum"] < 0.2:
        recs.append("escalate_model")

    if not recs:
        recs.append("force_new_specialist")

    return recs


def reset(state):
    """Reset stall state after a successful strategy change."""
    state["mode"] = "phasic"
    state["momentum"] = 0.5
    state["retry_count"] = 0
    return state
