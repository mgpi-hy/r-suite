"""
Rector model client: Claude Code CLI or local/hosted OpenAI-compatible servers.
Set RECTOR_PROVIDER and RECTOR_MODEL to select a non-CLI backend.

Three model tiers:
  haiku   - sensors, classifier (cheap, fast)
  sonnet  - specialists, tracks, integrator (workhorse)
  opus    - escalated integrator (expensive, on-demand)

System prompts go via --system-prompt flag. User messages go via stdin.
No duplication between the two channels.

Retry/backoff: exponential backoff with jitter on retriable errors.
Circuit breaker: after N consecutive failures, stop for M seconds.
"""

import subprocess
import json
import os
import shutil
import time
import random
import threading

_CLAUDE_CLI = shutil.which("claude")
# CLI absence must not prevent local-model mode from importing.
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from shared.model_http import chat_completion
from local_tools import TOOLS, execute_tool

_call_count = 0
_model_counts = {"haiku": 0, "sonnet": 0, "opus": 0}
_counter_lock = threading.Lock()


# --- Retry configuration ---

MAX_RETRIES = 3
BASE_DELAY = 1.0   # seconds
MAX_DELAY = 30.0   # seconds

# errors that warrant a retry (transient)
_RETRIABLE_PATTERNS = [
    "rate limit",
    "rate_limit",
    "overloaded",
    "timeout",
    "timed out",
    "connection reset",
    "connection refused",
    "503",
    "502",
    "500",
    "ECONNRESET",
    "ETIMEDOUT",
    "temporarily unavailable",
]

# errors that should NOT be retried (permanent)
_PERMANENT_PATTERNS = [
    "invalid",
    "unauthorized",
    "forbidden",
    "not found",
    "api key",
]


def _is_retriable(error_text: str) -> bool:
    """Classify an error as retriable or permanent."""
    lower = error_text.lower()
    # check permanent first (takes priority)
    for pattern in _PERMANENT_PATTERNS:
        if pattern in lower:
            return False
    # check retriable
    for pattern in _RETRIABLE_PATTERNS:
        if pattern in lower:
            return True
    # unknown errors: retry once (might be transient)
    return True


def _backoff_delay(attempt: int) -> float:
    """Exponential backoff with jitter."""
    delay = min(BASE_DELAY * (2 ** attempt), MAX_DELAY)
    jitter = random.uniform(0, delay * 0.3)
    return delay + jitter


# --- Circuit breaker ---

class CircuitBreaker:
    """
    After N consecutive failures, open the circuit for M seconds.
    Prevents hammering a down service.

    States:
    - CLOSED: normal operation, requests go through
    - OPEN: too many failures, requests rejected immediately
    - HALF_OPEN: cooldown expired, allow one probe request
    """
    CLOSED = "closed"
    OPEN = "open"
    HALF_OPEN = "half_open"

    def __init__(self, failure_threshold=5, cooldown=30.0):
        self.failure_threshold = failure_threshold
        self.cooldown = cooldown
        self._state = self.CLOSED
        self._failure_count = 0
        self._last_failure_time = 0.0
        self._lock = threading.Lock()

    @property
    def state(self):
        with self._lock:
            if self._state == self.OPEN:
                if time.time() - self._last_failure_time > self.cooldown:
                    self._state = self.HALF_OPEN
            return self._state

    def record_success(self):
        with self._lock:
            self._failure_count = 0
            self._state = self.CLOSED

    def record_failure(self):
        with self._lock:
            self._failure_count += 1
            self._last_failure_time = time.time()
            if self._failure_count >= self.failure_threshold:
                self._state = self.OPEN

    def allow_request(self) -> bool:
        s = self.state
        if s == self.CLOSED:
            return True
        if s == self.HALF_OPEN:
            return True  # allow one probe
        return False  # OPEN: reject


_circuit = CircuitBreaker(failure_threshold=5, cooldown=30.0)


def get_usage_stats():
    with _counter_lock:
        return {
            "total": _call_count,
            "circuit": _circuit.state,
            **_model_counts,
        }


def _execute_cli(cmd, combined, timeout):
    """Run a CLI subprocess with retry logic and circuit breaking."""
    global _call_count
    with _counter_lock:
        _call_count += 1

    env = {k: v for k, v in os.environ.items() if k != "CLAUDECODE"}

    last_error = None
    for attempt in range(MAX_RETRIES + 1):
        # circuit breaker check
        if not _circuit.allow_request():
            raise RuntimeError(
                f"Circuit breaker OPEN: Claude CLI has failed "
                f"{_circuit._failure_count} times consecutively. "
                f"Waiting {_circuit.cooldown}s before retrying."
            )

        try:
            result = subprocess.run(
                cmd,
                input=combined,
                capture_output=True,
                text=True,
                encoding="utf-8",
                timeout=timeout,
                env=env,
            )

            if result.returncode != 0:
                error_text = result.stderr[:500]
                if _is_retriable(error_text) and attempt < MAX_RETRIES:
                    delay = _backoff_delay(attempt)
                    _circuit.record_failure()
                    last_error = error_text
                    time.sleep(delay)
                    continue
                else:
                    _circuit.record_failure()
                    raise RuntimeError(
                        f"CLI failed (exit {result.returncode}): {error_text}"
                    )

            # success
            _circuit.record_success()

            try:
                output = json.loads(result.stdout)
                return output.get("result", result.stdout).strip()
            except json.JSONDecodeError:
                return result.stdout.strip()

        except subprocess.TimeoutExpired:
            _circuit.record_failure()
            if attempt < MAX_RETRIES:
                last_error = f"Timeout after {timeout}s"
                delay = _backoff_delay(attempt)
                time.sleep(delay)
                continue
            raise RuntimeError(f"CLI timed out after {MAX_RETRIES + 1} attempts")

        except RuntimeError:
            raise  # re-raise our own errors

        except Exception as e:
            _circuit.record_failure()
            if attempt < MAX_RETRIES and _is_retriable(str(e)):
                last_error = str(e)
                delay = _backoff_delay(attempt)
                time.sleep(delay)
                continue
            raise RuntimeError(f"CLI error after {attempt + 1} attempts: {e}")

    raise RuntimeError(
        f"CLI failed after {MAX_RETRIES + 1} attempts. Last error: {last_error}"
    )


def _compatible_call(model, system, user_message, max_tokens, timeout, tools=None, project_dir=None):
    provider = os.environ.get("RECTOR_PROVIDER", "claude-cli")
    if provider not in ("ollama", "lmstudio", "openai-compatible"):
        raise ValueError("RECTOR_PROVIDER must be claude-cli, ollama, lmstudio, or openai-compatible")
    default_url = "http://localhost:1234/v1" if provider == "lmstudio" else "http://localhost:11434/v1"
    base_url = os.environ.get("RECTOR_BASE_URL", default_url if provider != "openai-compatible" else "")
    model_name = os.environ.get(f"RECTOR_{model.upper()}_MODEL") or os.environ.get("RECTOR_MODEL", "")
    api_key = os.environ.get("RECTOR_API_KEY", "")
    allowed = set(TOOLS if tools is None else tools).intersection(TOOLS)
    requested_tools = [TOOLS[name] for name in sorted(allowed)]
    root = str(Path(project_dir or os.getcwd()).resolve())
    messages = [{"role": "system", "content": system}, {"role": "user", "content": user_message}]
    if tools and "WebSearch" in tools:
        messages[0]["content"] += "\nWebSearch is unavailable with this backend. Use WebFetch for known URLs; do not invent search results."
    deadline = time.monotonic() + timeout
    global _call_count
    with _counter_lock:
        _call_count += 1
    for _ in range(16):
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            raise RuntimeError("Model/tool execution timed out.")
        message = chat_completion(base_url, model_name, messages, api_key=api_key,
                                  max_tokens=max_tokens, timeout=remaining, tools=requested_tools)
        calls = message.get("tool_calls") or []
        if not calls:
            text = message.get("content")
            if not isinstance(text, str) or not text.strip():
                raise RuntimeError("Model returned no text response.")
            return text.strip()
        messages.append({**message, "role": "assistant"})
        for item in calls:
            try:
                if time.monotonic() >= deadline:
                    raise RuntimeError("Tool execution timed out.")
                function = item["function"]
                result = execute_tool(function["name"], json.loads(function["arguments"]), root,
                                      allowed, timeout=max(0.1, deadline - time.monotonic()))
            except Exception as error:
                result = json.dumps({"error": str(error)})
            messages.append({"role": "tool", "tool_call_id": item["id"], "content": result})
    raise RuntimeError("Model exceeded the 16-round tool-call limit.")


def call(model, system, user_message, max_tokens=1024, timeout=120):
    """
    Single LLM call via Claude Code CLI.

    model: "haiku", "sonnet", or "opus"
    system: system prompt string (passed via --system-prompt)
    user_message: user message string (passed via stdin)
    timeout: subprocess timeout in seconds (default 120)
    """
    with _counter_lock:
        _model_counts[model] = _model_counts.get(model, 0) + 1

    if os.environ.get("RECTOR_PROVIDER", "claude-cli") != "claude-cli":
        return _compatible_call(model, system, user_message, max_tokens, timeout, tools=[])
    if _CLAUDE_CLI is None:
        raise RuntimeError("Claude CLI is not installed. Set RECTOR_PROVIDER=ollama and RECTOR_MODEL to an installed model, or configure another compatible server.")
    cmd = [
        _CLAUDE_CLI, "-p",
        "--model", model,
        "--system-prompt", system,
        "--output-format", "json",
        "--tools", "",
    ]

    return _execute_cli(cmd, user_message, timeout=timeout)


def call_with_tools(model, system, user_message, tools=None, max_tokens=4096, timeout=300, project_dir=None):
    """
    LLM call with tool access. For specialists that need to read/write
    files, run commands, search, etc.

    timeout: subprocess timeout in seconds (default 300)
    """
    with _counter_lock:
        _model_counts[model] = _model_counts.get(model, 0) + 1

    if os.environ.get("RECTOR_PROVIDER", "claude-cli") != "claude-cli":
        return _compatible_call(model, system, user_message, max_tokens, timeout, tools=tools, project_dir=project_dir)
    if _CLAUDE_CLI is None:
        raise RuntimeError("Claude CLI is not installed. Configure RECTOR_PROVIDER and RECTOR_MODEL for local execution.")
    cmd = [
        _CLAUDE_CLI, "-p",
        "--model", model,
        "--system-prompt", system,
        "--output-format", "json",
    ]

    if tools is not None:
        cmd.extend(["--tools", ",".join(tools) if tools else ""])

    return _execute_cli(cmd, user_message, timeout=timeout)
