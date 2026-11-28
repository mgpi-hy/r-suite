"""
Hybrid model client for Register.
CLI route (Max billing) or SDK route (API key).
"""

import subprocess
import json
import os
import shutil
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from shared.model_http import complete_text

_CLAUDE_CLI = shutil.which("claude")
CLI_AVAILABLE = _CLAUDE_CLI is not None


def call_via_cli(system: str, user_message: str, max_tokens: int = 4096, model: str = "sonnet") -> str:
    """Call claude CLI using Max subscription. No token cost."""
    if not CLI_AVAILABLE:
        raise RuntimeError("Claude CLI is not installed. Choose a local or hosted model server in Settings.")
    env = {k: v for k, v in os.environ.items() if k != "CLAUDECODE"}

    result = subprocess.run(
        [
            _CLAUDE_CLI, "-p",
            "--model", model,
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


def call_via_sdk(api_key: str, system: str, user_message: str, max_tokens: int = 4096, model: str = "claude-sonnet-4-20250514", base_url: str = "https://api.anthropic.com/v1") -> str:
    """Call via anthropic SDK with user-provided API key."""
    import anthropic
    client = anthropic.Anthropic(api_key=api_key, base_url=base_url.rstrip("/").removesuffix("/v1"))

    response = client.messages.create(
        model=model,
        max_tokens=max_tokens,
        system=system,
        messages=[{"role": "user", "content": user_message}],
    )

    return response.content[0].text
