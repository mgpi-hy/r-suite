"""
Rector client. All calls through Claude Code CLI on Max subscription.
No API, no SDK, no per-token cost, no inference parameter tuning.

Three model tiers:
  haiku   - sensors, classifier (cheap, fast)
  sonnet  - specialists, tracks, integrator (workhorse)
  opus    - escalated integrator (expensive, on-demand)

System prompts are folded into the user message via stdin to avoid
Windows command line length limits (~8K chars). A short identity
line goes on the CLI; everything else goes in the message.
"""

import subprocess
import json
import os
import shutil

_CLAUDE_CLI = shutil.which("claude")
if _CLAUDE_CLI is None:
    raise RuntimeError("Claude Code CLI not found. Install it or add to PATH.")

_call_count = 0
_model_counts = {"haiku": 0, "sonnet": 0, "opus": 0}

# short CLI system prompts (under 500 chars, safe for command line)
_CLI_IDENTITY = {
    "haiku": "You are a fast perception module in Rector, a multi-agent task orchestrator. Follow instructions exactly. Be concise.",
    "sonnet": "You are a specialist agent in Rector, a multi-agent task orchestrator. Do your assigned job thoroughly.",
    "opus": "You are the senior integration agent in Rector, a multi-agent task orchestrator. Handle complex reasoning and resolve conflicts between perspectives.",
}


def get_usage_stats():
    return {"total": _call_count, **_model_counts}


def call(model, system, user_message, max_tokens=1024):
    """
    Single LLM call via Claude Code CLI.

    model: "haiku", "sonnet", or "opus"
    system: system prompt string (folded into user message to avoid CLI length limits)
    user_message: user message string
    max_tokens: max output tokens
    """
    global _call_count
    _call_count += 1
    _model_counts[model] = _model_counts.get(model, 0) + 1

    env = {k: v for k, v in os.environ.items() if k != "CLAUDECODE"}
    cli_identity = _CLI_IDENTITY.get(model, _CLI_IDENTITY["sonnet"])

    # fold full system prompt into the user message via stdin
    combined = f"INSTRUCTIONS:\n{system}\n\nUSER REQUEST:\n{user_message}"

    result = subprocess.run(
        [
            _CLAUDE_CLI, "-p",
            "--model", model,
            "--system-prompt", cli_identity,
            "--output-format", "json",
            "--tools", "",
        ],
        input=combined,
        capture_output=True,
        text=True,
        encoding="utf-8",
        timeout=120,
        env=env,
    )

    if result.returncode != 0:
        raise RuntimeError(
            f"CLI failed (exit {result.returncode}): {result.stderr[:500]}"
        )

    try:
        output = json.loads(result.stdout)
        return output.get("result", result.stdout).strip()
    except json.JSONDecodeError:
        return result.stdout.strip()


def call_with_tools(model, system, user_message, tools=None, max_tokens=4096):
    """
    LLM call with tool access. For specialists that need to read/write
    files, run commands, search, etc.

    tools: list of tool names to allow, or None for no tools.
    """
    global _call_count
    _call_count += 1
    _model_counts[model] = _model_counts.get(model, 0) + 1

    env = {k: v for k, v in os.environ.items() if k != "CLAUDECODE"}
    cli_identity = _CLI_IDENTITY.get(model, _CLI_IDENTITY["sonnet"])

    combined = f"INSTRUCTIONS:\n{system}\n\nUSER REQUEST:\n{user_message}"

    cmd = [
        _CLAUDE_CLI, "-p",
        "--model", model,
        "--system-prompt", cli_identity,
        "--output-format", "json",
    ]

    if tools is not None:
        cmd.extend(["--tools", ",".join(tools) if tools else ""])

    result = subprocess.run(
        cmd,
        input=combined,
        capture_output=True,
        text=True,
        encoding="utf-8",
        timeout=300,
        env=env,
    )

    if result.returncode != 0:
        raise RuntimeError(
            f"CLI failed (exit {result.returncode}): {result.stderr[:500]}"
        )

    try:
        output = json.loads(result.stdout)
        return output.get("result", result.stdout).strip()
    except json.JSONDecodeError:
        return result.stdout.strip()
