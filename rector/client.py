"""
Rector client. All calls through Claude Code CLI on Max subscription.
No API, no SDK, no per-token cost, no inference parameter tuning.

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
if _CLAUDE_CLI is None:
    raise RuntimeError("Claude Code CLI not found. Install it or add to PATH.")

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

    cmd = [
        _CLAUDE_CLI, "-p",
        "--model", model,
        "--system-prompt", system,
        "--output-format", "json",
        "--tools", "",
    ]

    return _execute_cli(cmd, user_message, timeout=timeout)


def call_with_tools(model, system, user_message, tools=None, max_tokens=4096, timeout=300):
    """
    LLM call with tool access. For specialists that need to read/write
    files, run commands, search, etc.

    timeout: subprocess timeout in seconds (default 300)
    """
    with _counter_lock:
        _model_counts[model] = _model_counts.get(model, 0) + 1

    cmd = [
        _CLAUDE_CLI, "-p",
        "--model", model,
        "--system-prompt", system,
        "--output-format", "json",
    ]

    if tools is not None:
        cmd.extend(["--tools", ",".join(tools) if tools else ""])

    return _execute_cli(cmd, user_message, timeout=timeout)
