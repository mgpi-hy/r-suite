"""Tool execution for local/compatible models. File paths stay in the project.

Bash runs with the user's privileges; cwd is not a shell sandbox. The caller
only advertises tools enabled by Rector's existing specialist routing plan.
"""
import json
import os
from pathlib import Path
import re
import signal
import subprocess
from urllib.request import urlopen
from urllib.parse import urlsplit


def definition(name, description, properties, required):
    return {"type": "function", "function": {
        "name": name, "description": description,
        "parameters": {"type": "object", "properties": {k: {"type": "string", "description": v} for k, v in properties.items()}, "required": required, "additionalProperties": False},
    }}


TOOLS = {
    "Read": definition("Read", "Read a UTF-8 file in the project.", {"path": "Project-relative file path"}, ["path"]),
    "Write": definition("Write", "Write a UTF-8 file in the project.", {"path": "Project-relative path", "content": "Complete file contents"}, ["path", "content"]),
    "Edit": definition("Edit", "Replace one exact, unique text occurrence in a project file.", {"path": "Project-relative path", "old_text": "Exact unique text to replace", "new_text": "Replacement text"}, ["path", "old_text", "new_text"]),
    "Glob": definition("Glob", "Find project files by glob pattern, excluding .git and dependency directories.", {"pattern": "Glob pattern, for example **/*.py"}, ["pattern"]),
    "Grep": definition("Grep", "Search project text files for a regular expression.", {"pattern": "Regular expression", "glob": "Optional file glob (default **/*)"}, ["pattern"]),
    "Bash": definition("Bash", "Run a shell command in the project directory, with a 30-second limit. Commands use the user's privileges.", {"command": "Shell command"}, ["command"]),
    "WebFetch": definition("WebFetch", "Read a known public HTTP(S) URL. Returns at most 20,000 characters.", {"url": "HTTP(S) URL"}, ["url"]),
}


def project_path(root, path):
    result = (root / path).resolve()
    if not result.is_relative_to(root) or ".git" in result.relative_to(root).parts:
        raise ValueError("Path must stay inside the project and outside .git.")
    return result


def project_files(root, pattern):
    if Path(pattern).is_absolute() or ".." in Path(pattern).parts:
        raise ValueError("Use a project-relative glob without parent traversal.")
    ignored = {".git", "node_modules", ".venv", "__pycache__"}
    for path in root.glob(pattern):
        if ignored.intersection(path.relative_to(root).parts) or not path.is_file():
            continue
        resolved = project_path(root, str(path.relative_to(root)))
        yield resolved


def execute_tool(name, arguments, root, allowed, timeout=30):
    if name not in allowed or name not in TOOLS:
        raise ValueError(f"Tool {name!r} is not enabled for this specialist.")
    root = Path(root).resolve()
    if not isinstance(arguments, dict):
        raise ValueError("Tool arguments must be an object.")
    if name in ("Read", "Write", "Edit"):
        path = project_path(root, arguments["path"])
        if name == "Read":
            with path.open(encoding="utf-8") as handle:
                return handle.read(20000)
        if name == "Write":
            content = arguments["content"]
        else:
            original = path.read_text()
            old = arguments["old_text"]
            if not old or original.count(old) != 1:
                raise ValueError("Edit requires exactly one matching occurrence.")
            content = original.replace(old, arguments["new_text"], 1)
        if not isinstance(content, str):
            raise ValueError("File content must be text.")
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")
        return f"Saved {path.relative_to(root)}"
    if name in ("Glob", "Grep"):
        pattern = arguments["pattern"] if name == "Glob" else arguments.get("glob", "**/*")
        matches = []
        expression = re.compile(arguments["pattern"]) if name == "Grep" else None
        for path in project_files(root, pattern):
            relative = str(path.relative_to(root))
            if expression is None:
                matches.append(relative)
            else:
                try:
                    with path.open(encoding="utf-8") as handle:
                        for index, line in enumerate(handle, 1):
                            if expression.search(line):
                                matches.append(f"{relative}:{index}:{line.rstrip()[:300]}")
                                if len(matches) >= 100: break
                except (UnicodeError, OSError):
                    continue
            if len(matches) >= 100: break
        return "\n".join(matches)
    if name == "Bash":
        process = subprocess.Popen(arguments["command"], cwd=root, shell=True,
                                   stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                   text=True, start_new_session=True)
        try:
            output, _ = process.communicate(timeout=min(timeout, 30))
        except subprocess.TimeoutExpired:
            os.killpg(process.pid, signal.SIGKILL)
            process.communicate()
            raise RuntimeError("Command exceeded its time limit.")
        return json.dumps({"exit_code": process.returncode, "output": output[-20000:]})
    if name == "WebFetch":
        url = arguments["url"]
        if urlsplit(url).scheme not in ("http", "https"):
            raise ValueError("WebFetch requires an HTTP(S) URL.")
        with urlopen(url, timeout=min(timeout, 20)) as response:
            return response.read(20000).decode("utf-8", errors="replace")
    raise ValueError("Unsupported tool")
