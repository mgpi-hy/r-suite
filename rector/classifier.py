"""
Task Classifier. Haiku call to classify task mode + features.

Primary mode: code / write / research / analyze
Secondary features: has_files, multi_file, greenfield, debugging, iterative, ambiguous
"""

from client import call

CLASSIFY_PROMPT = (
    "You are a task classifier for a multi-agent orchestrator. "
    "Classify the user's task.\n\n"
    "MODE (pick exactly one): code, write, research, analyze\n"
    "FEATURES (pick all that apply): "
    "has_files, multi_file, greenfield, debugging, iterative, ambiguous\n\n"
    "Output format (nothing else):\n"
    "mode: <mode>\n"
    "features: <comma-separated features or none>"
)


def classify(task_description, workspace_summary=""):
    """
    Classify a task. Returns dict with mode and features.
    Falls back to heuristics if the Haiku call fails.
    """
    user_msg = task_description
    if workspace_summary:
        user_msg = f"WORKSPACE:\n{workspace_summary}\n\nTASK:\n{task_description}"

    try:
        raw = call("haiku", CLASSIFY_PROMPT, user_msg, max_tokens=50)
        return _parse_classification(raw)
    except Exception:
        return _heuristic_classify(task_description)


def _parse_classification(raw):
    """Parse the Haiku output into structured classification."""
    mode = "code"  # default
    features = []

    for line in raw.strip().split("\n"):
        line = line.strip().lower()
        if line.startswith("mode:"):
            m = line.split(":", 1)[1].strip()
            if m in ("code", "write", "research", "analyze"):
                mode = m
        elif line.startswith("features:"):
            feat_str = line.split(":", 1)[1].strip()
            if feat_str and feat_str != "none":
                features = [f.strip() for f in feat_str.split(",")]

    return {"mode": mode, "features": features}


def _heuristic_classify(task):
    """Keyword fallback if Haiku call fails."""
    task_lower = task.lower()

    code_words = {"fix", "bug", "implement", "function", "class", "test",
                  "error", "compile", "build", "refactor", "import", "code"}
    write_words = {"write", "draft", "essay", "post", "letter", "article",
                   "prose", "edit", "rewrite", "voice", "outline"}
    research_words = {"find", "search", "research", "source", "cite",
                      "compare", "review", "survey", "literature"}
    analyze_words = {"data", "analyze", "chart", "graph", "statistics",
                     "csv", "sql", "pandas", "dataset", "visualize"}

    words = set(task_lower.split())
    scores = {
        "code": len(words & code_words),
        "write": len(words & write_words),
        "research": len(words & research_words),
        "analyze": len(words & analyze_words),
    }

    mode = max(scores, key=scores.get) if max(scores.values()) > 0 else "code"

    features = []
    if any(c in task for c in ["/", "\\", ".py", ".js", ".ts", ".md"]):
        features.append("has_files")
    if "?" in task:
        features.append("ambiguous")

    return {"mode": mode, "features": features}
