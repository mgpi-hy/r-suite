"""
Hybrid model client for Register.
CLI route (Max billing) or SDK route (API key).
"""

import subprocess
import json
import os
import shutil
from typing import Optional

_CLAUDE_CLI = shutil.which("claude")
CLI_AVAILABLE = _CLAUDE_CLI is not None


def call_via_cli(system: str, user_message: str, max_tokens: int = 4096) -> str:
    """Call claude CLI using Max subscription. No token cost."""
    env = {k: v for k, v in os.environ.items() if k != "CLAUDECODE"}

    result = subprocess.run(
        [
            _CLAUDE_CLI, "-p",
            "--model", "sonnet",
            "--system-prompt", system,
            "--output-format", "json",
            "--tools", "",
        ],
        input=user_message,
        capture_output=True,
        text=True,
        timeout=120,
        env=env,
    )

    if result.returncode != 0:
        raise RuntimeError(f"Claude CLI failed (exit {result.returncode}): {result.stderr}")

    try:
        output = json.loads(result.stdout)
        return output.get("result", result.stdout).strip()
    except json.JSONDecodeError:
        return result.stdout.strip()


def call_via_sdk(api_key: str, system: str, user_message: str, max_tokens: int = 4096) -> str:
    """Call via anthropic SDK with user-provided API key."""
    import anthropic
    client = anthropic.Anthropic(api_key=api_key)

    response = client.messages.create(
        model="claude-sonnet-4-20250514",
        max_tokens=max_tokens,
        system=system,
        messages=[{"role": "user", "content": user_message}],
    )

    return response.content[0].text
