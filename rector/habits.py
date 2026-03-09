"""
Habit Tracker. Free layer, no API calls.

Tracks which specialist configurations work for which task types
in this project. Biases future routing based on learned patterns.

Same mechanism as Poly's basal ganglia: slow, statistical,
procedural learning from co-activation patterns.
"""

import json
import os

HABITS_FILE = None  # set per-project


def init(project_dir):
    """Initialize habits for a project."""
    global HABITS_FILE
    rector_dir = os.path.join(project_dir, ".rector")
    os.makedirs(rector_dir, exist_ok=True)
    HABITS_FILE = os.path.join(rector_dir, "habits.json")


def load():
    if HABITS_FILE is None or not os.path.exists(HABITS_FILE):
        return {"patterns": {}, "specialist_success": {}}
    try:
        with open(HABITS_FILE, "r") as f:
            return json.load(f)
    except (json.JSONDecodeError, IOError):
        return {"patterns": {}, "specialist_success": {}}


def save(habits):
    if HABITS_FILE is None:
        return
    with open(HABITS_FILE, "w") as f:
        json.dump(habits, f, indent=2)


def record(habits, mode, features, specialists_used, success):
    """
    Record a task outcome for habit learning.

    mode: "code", "write", "research", "analyze"
    features: list of feature strings
    specialists_used: list of specialist names that fired
    success: bool
    """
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

    # track per-specialist success rates
    for spec in specialists_used:
        if spec not in habits["specialist_success"]:
            habits["specialist_success"][spec] = {"count": 0, "success": 0}
        habits["specialist_success"][spec]["count"] += 1
        if success:
            habits["specialist_success"][spec]["success"] += 1

    save(habits)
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
