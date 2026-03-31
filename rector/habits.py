"""
Habit Tracker. Free layer, no API calls.

Tracks which specialist configurations work for which task types
in this project. Biases future routing based on learned patterns.

Same mechanism as Poly's basal ganglia: slow, statistical,
procedural learning from co-activation patterns.
"""

import json
import os

DECAY_FACTOR = 0.95


def init(project_dir):
    """Initialize habits for a project. Returns config dict."""
    rector_dir = os.path.join(project_dir, ".rector")
    os.makedirs(rector_dir, exist_ok=True)
    return {"habits_file": os.path.join(rector_dir, "habits.json")}


def load(config):
    habits_file = config["habits_file"]
    if not os.path.exists(habits_file):
        return {"patterns": {}, "specialist_success": {}}
    try:
        with open(habits_file, "r") as f:
            return json.load(f)
    except (json.JSONDecodeError, IOError):
        return {"patterns": {}, "specialist_success": {}}


def save(config, habits):
    """Save habits to disk, applying decay to all existing counts first."""
    # Apply decay so old patterns fade over time
    for key, spec_entries in habits.get("patterns", {}).items():
        for spec_key, entry in spec_entries.items():
            entry["count"] *= DECAY_FACTOR
            entry["success"] *= DECAY_FACTOR

    for spec, entry in habits.get("specialist_success", {}).items():
        entry["count"] *= DECAY_FACTOR
        entry["success"] *= DECAY_FACTOR

    habits_file = config["habits_file"]
    with open(habits_file, "w") as f:
        json.dump(habits, f, indent=2)


def _compute_credits(specialists_used, success, specialist_order=None,
                     critic_fixed_issue=False):
    """
    Compute weighted credits for each specialist.

    Temporal credit assignment:
    - Base credit: 1.0 on success, 0.5 on failure
    - Late-firing bonus (success only): multiply by (1.0 + 0.1 * position_index)
    - Critic bonus: extra 0.3 if critic flagged an issue that was fixed on retry

    Returns dict of specialist_name -> credit_value.
    """
    base = 1.0 if success else 0.5
    credits = {}

    if specialist_order and success:
        # Use the explicit ordering for positional bonuses
        order_map = {name: idx for idx, name in enumerate(specialist_order)}
        for spec in specialists_used:
            idx = order_map.get(spec, 0)
            credit = base * (1.0 + 0.1 * idx)
            if spec == "critic" and critic_fixed_issue:
                credit += 0.3
            credits[spec] = credit
    else:
        # No ordering info or failure: flat credit
        for spec in specialists_used:
            credit = base
            if success and spec == "critic" and critic_fixed_issue:
                credit += 0.3
            credits[spec] = credit

    return credits


def record(config, habits, mode, features, specialists_used, success,
           specialist_order=None, critic_fixed_issue=False):
    """
    Record a task outcome for habit learning.

    mode: "code", "write", "research", "analyze"
    features: list of feature strings
    specialists_used: list of specialist names that fired
    success: bool
    specialist_order: optional list giving the order specialists fired in
    critic_fixed_issue: bool, True if critic flagged an issue fixed on retry
    """
    credits = _compute_credits(specialists_used, success, specialist_order,
                               critic_fixed_issue)

    # track mode+features -> specialist success
    key = f"{mode}|{'|'.join(sorted(features))}" if features else mode

    if key not in habits["patterns"]:
        habits["patterns"][key] = {}

    spec_key = "|".join(sorted(specialists_used))
    entry = habits["patterns"][key].get(spec_key, {"count": 0, "success": 0})
    entry["count"] += 1
    if success:
        entry["success"] += 1
    habits["patterns"][key][spec_key] = entry

    # track per-specialist success rates with weighted credits
    for spec in specialists_used:
        if spec not in habits["specialist_success"]:
            habits["specialist_success"][spec] = {"count": 0, "success": 0}
        credit = credits[spec]
        habits["specialist_success"][spec]["count"] += credit
        if success:
            habits["specialist_success"][spec]["success"] += credit

    save(config, habits)
    return habits


def get_bias(habits, mode, features):
    """
    Given current mode and features, return specialist biases.
    Returns dict of specialist_name -> bonus_score (0.0 to 0.5).
    """
    key = f"{mode}|{'|'.join(sorted(features))}" if features else mode
    patterns = habits.get("patterns", {}).get(key, {})

    if not patterns:
        return {}

    # find the most successful specialist pattern for this task type
    bias = {}
    for spec_key, stats in patterns.items():
        if stats["count"] < 2:
            continue  # not enough data
        success_rate = stats["success"] / stats["count"]
        for spec in spec_key.split("|"):
            bonus = 0.5 * success_rate
            bias[spec] = max(bias.get(spec, 0), bonus)

    return bias
