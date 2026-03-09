"""
Workspace Scanner. Free layer, no API calls.

Reads project state from the filesystem: file tree, git status,
project type detection, prior session state. Provides compressed
workspace summary to all downstream layers.

Poly's hippocampus retrieved memories from narrative history.
Rector's scanner retrieves state from the filesystem.
"""

import os
import subprocess
import json
from pathlib import Path


# files/dirs to always skip
SKIP = {
    ".git", "node_modules", "__pycache__", ".venv", "venv",
    ".rector", ".next", "dist", "build", ".cache",
    ".DS_Store", "Thumbs.db",
}

# max files to list before truncating
MAX_FILES = 200

# max depth for tree walk
MAX_DEPTH = 4


def scan(project_dir):
    """
    Scan the workspace. Returns a dict with:
    - tree: list of relative file paths
    - git: git status summary (or None)
    - project_type: detected project type info
    - rector_state: prior session state (or None)
    - summary: compressed text summary for injection into prompts
    """
    project_dir = os.path.abspath(project_dir)

    tree = _walk_tree(project_dir)
    git = _git_status(project_dir)
    project_type = _detect_project(project_dir, tree)
    rector_state = _load_rector_state(project_dir)

    summary = _build_summary(project_dir, tree, git, project_type, rector_state)

    return {
        "tree": tree,
        "git": git,
        "project_type": project_type,
        "rector_state": rector_state,
        "summary": summary,
    }


def _walk_tree(root, max_depth=MAX_DEPTH):
    """Walk the file tree, respecting skip list and depth limit."""
    files = []
    root = Path(root)

    def _walk(path, depth):
        if depth > max_depth:
            return
        try:
            entries = sorted(path.iterdir())
        except PermissionError:
            return

        for entry in entries:
            if entry.name in SKIP:
                continue
            rel = str(entry.relative_to(root)).replace("\\", "/")
            if entry.is_file():
                files.append(rel)
                if len(files) >= MAX_FILES:
                    return
            elif entry.is_dir():
                _walk(entry, depth + 1)
                if len(files) >= MAX_FILES:
                    return

    _walk(root, 0)
    return files


def _git_status(project_dir):
    """Get git status if this is a git repo."""
    try:
        result = subprocess.run(
            ["git", "status", "--porcelain", "--branch"],
            cwd=project_dir,
            capture_output=True,
            text=True,
            timeout=10,
        )
        if result.returncode != 0:
            return None

        lines = result.stdout.strip().split("\n")
        branch = lines[0] if lines else "unknown"

        # get recent commits
        log_result = subprocess.run(
            ["git", "log", "--oneline", "-5"],
            cwd=project_dir,
            capture_output=True,
            text=True,
            timeout=10,
        )
        recent_commits = log_result.stdout.strip() if log_result.returncode == 0 else ""

        return {
            "branch": branch,
            "status_lines": lines[1:],  # skip branch line
            "dirty_files": len([l for l in lines[1:] if l.strip()]),
            "recent_commits": recent_commits,
        }
    except (FileNotFoundError, subprocess.TimeoutExpired):
        return None


def _detect_project(project_dir, tree):
    """Detect project type from file signatures."""
    info = {
        "languages": [],
        "frameworks": [],
        "has_tests": False,
        "build_system": None,
        "test_command": None,
    }

    filenames = {os.path.basename(f) for f in tree}
    extensions = {os.path.splitext(f)[1] for f in tree}

    # languages
    lang_map = {
        ".py": "python", ".js": "javascript", ".ts": "typescript",
        ".rs": "rust", ".go": "go", ".java": "java",
        ".rb": "ruby", ".cpp": "c++", ".c": "c",
        ".svelte": "svelte", ".vue": "vue", ".jsx": "react",
        ".tsx": "react-ts",
    }
    for ext, lang in lang_map.items():
        if ext in extensions:
            info["languages"].append(lang)

    # frameworks and build systems
    if "package.json" in filenames:
        info["build_system"] = "npm"
        info["test_command"] = "npm test"
    if "Cargo.toml" in filenames:
        info["build_system"] = "cargo"
        info["test_command"] = "cargo test"
    if "pyproject.toml" in filenames or "setup.py" in filenames:
        info["build_system"] = "python"
        info["test_command"] = "pytest"
    if "vite.config.ts" in filenames or "vite.config.js" in filenames:
        info["frameworks"].append("vite")
    if "next.config.js" in filenames or "next.config.mjs" in filenames:
        info["frameworks"].append("next")
    if "tailwind.config.js" in filenames or "tailwind.config.ts" in filenames:
        info["frameworks"].append("tailwind")
    if "svelte.config.js" in filenames:
        info["frameworks"].append("sveltekit")

    # tests
    test_patterns = ["test", "tests", "spec", "__tests__"]
    for f in tree:
        parts = f.lower().split("/")
        if any(p in test_patterns for p in parts) or "test" in os.path.basename(f).lower():
            info["has_tests"] = True
            break

    return info


def _load_rector_state(project_dir):
    """Load prior session state from .rector/ directory."""
    state_file = os.path.join(project_dir, ".rector", "state.json")
    if not os.path.exists(state_file):
        return None
    try:
        with open(state_file, "r") as f:
            return json.load(f)
    except (json.JSONDecodeError, IOError):
        return None


def _build_summary(project_dir, tree, git, project_type, rector_state):
    """Build a compressed text summary for prompt injection."""
    lines = [f"Project: {os.path.basename(project_dir)}"]

    if project_type["languages"]:
        lines.append(f"Languages: {', '.join(project_type['languages'])}")
    if project_type["frameworks"]:
        lines.append(f"Frameworks: {', '.join(project_type['frameworks'])}")
    if project_type["build_system"]:
        lines.append(f"Build: {project_type['build_system']}")
    if project_type["test_command"]:
        lines.append(f"Test command: {project_type['test_command']}")
    if project_type["has_tests"]:
        lines.append("Has test suite")

    lines.append(f"Files: {len(tree)}")

    if git:
        lines.append(f"Git: {git['branch']}")
        if git["dirty_files"]:
            lines.append(f"  {git['dirty_files']} dirty files")
        if git["recent_commits"]:
            lines.append(f"Recent commits:\n{git['recent_commits']}")

    if rector_state:
        last_task = rector_state.get("last_task", "")
        if last_task:
            lines.append(f"Last session task: {last_task}")
        gotchas = rector_state.get("gotchas", [])
        if gotchas:
            lines.append(f"Known gotchas: {'; '.join(gotchas[-3:])}")

    # abbreviated tree (first 30 files, then count)
    if len(tree) <= 30:
        lines.append("\nFile tree:")
        for f in tree:
            lines.append(f"  {f}")
    else:
        lines.append(f"\nFile tree ({len(tree)} files, showing first 30):")
        for f in tree[:30]:
            lines.append(f"  {f}")
        lines.append(f"  ... and {len(tree) - 30} more")

    return "\n".join(lines)
