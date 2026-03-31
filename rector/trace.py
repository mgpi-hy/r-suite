"""
Pipeline trace. Structured observability for a single Rector run.

Records timestamped events as the pipeline executes: phase starts/ends,
specialist firings, sensor results, tension scores, escalations, errors.
Replaces ad-hoc print() debugging and ad-hoc WebSocket event dicts.

No external dependencies. Just stdlib.
"""

import time
import json
import threading


class TraceEvent:
    """A single recorded event in the pipeline trace."""

    __slots__ = ("kind", "ts", "data")

    def __init__(self, kind, **data):
        self.kind = kind
        self.ts = time.time()
        self.data = data

    def to_dict(self):
        return {"kind": self.kind, "ts": self.ts, **self.data}

    def to_line(self):
        """Human-readable one-liner."""
        elapsed = self.data.get("_elapsed_ms")
        parts = [f"[{self.kind}]"]

        if self.kind == "phase_start":
            parts.append(self.data.get("phase", "?"))
        elif self.kind == "phase_end":
            phase = self.data.get("phase", "?")
            summary = self.data.get("result_summary", "")
            parts.append(f"{phase} ({elapsed}ms)" if elapsed else phase)
            if summary:
                parts.append(f"-> {summary[:120]}")
        elif self.kind == "specialist_fired":
            name = self.data.get("name", "?")
            model = self.data.get("model", "?")
            dur = self.data.get("duration_ms")
            parts.append(f"{name} ({model})")
            if dur is not None:
                parts.append(f"{dur}ms")
        elif self.kind == "sensor_result":
            name = self.data.get("name", "?")
            tags = self.data.get("tags", [])
            parts.append(f"{name}: {', '.join(tags)}")
        elif self.kind == "tension_score":
            score = self.data.get("score", 0)
            ct = self.data.get("crosstalk_triggered", False)
            parts.append(f"tension={score:.2f}")
            if ct:
                parts.append("(crosstalk)")
        elif self.kind == "escalation":
            reason = self.data.get("reason", "?")
            fm = self.data.get("from_model", "?")
            tm = self.data.get("to_model", "?")
            parts.append(f"{fm} -> {tm}: {reason}")
        elif self.kind == "error":
            phase = self.data.get("phase", "?")
            msg = self.data.get("error_msg", "?")
            parts.append(f"{phase}: {msg[:200]}")
        elif self.kind == "cancelled":
            phase = self.data.get("phase", "?")
            parts.append(f"at {phase}")
        else:
            # generic fallback
            for k, v in self.data.items():
                if k.startswith("_"):
                    continue
                parts.append(f"{k}={v}")

        return " ".join(parts)


class PipelineTrace:
    """
    Accumulates events for one pipeline run. Thread-safe.

    Usage:
        trace = PipelineTrace()
        trace.phase_start("scanner")
        # ... do work ...
        trace.phase_end("scanner", "42 files scanned")
        trace.specialist_fired("executor", "sonnet", tokens_used=1200, duration_ms=4500)
        print(trace.to_summary())
        print(trace.to_json())
    """

    def __init__(self):
        self._events = []
        self._lock = threading.Lock()
        self._phase_starts = {}  # phase_name -> timestamp for elapsed calc

    def _record(self, event):
        with self._lock:
            self._events.append(event)

    def phase_start(self, phase_name):
        event = TraceEvent("phase_start", phase=phase_name)
        self._phase_starts[phase_name] = event.ts
        self._record(event)

    def phase_end(self, phase_name, result_summary=""):
        start_ts = self._phase_starts.pop(phase_name, None)
        elapsed_ms = round((time.time() - start_ts) * 1000) if start_ts else None
        event = TraceEvent(
            "phase_end",
            phase=phase_name,
            result_summary=result_summary,
            _elapsed_ms=elapsed_ms,
        )
        self._record(event)

    def specialist_fired(self, name, model, tokens_used=None, duration_ms=None):
        event = TraceEvent(
            "specialist_fired",
            name=name,
            model=model,
            tokens_used=tokens_used,
            duration_ms=duration_ms,
        )
        self._record(event)

    def sensor_result(self, name, tags):
        event = TraceEvent("sensor_result", name=name, tags=tags)
        self._record(event)

    def tension_score(self, score, crosstalk_triggered=False):
        event = TraceEvent(
            "tension_score",
            score=score,
            crosstalk_triggered=crosstalk_triggered,
        )
        self._record(event)

    def escalation(self, reason, from_model, to_model):
        event = TraceEvent(
            "escalation",
            reason=reason,
            from_model=from_model,
            to_model=to_model,
        )
        self._record(event)

    def error(self, phase, error_msg):
        event = TraceEvent("error", phase=phase, error_msg=str(error_msg))
        self._record(event)

    def cancelled(self, phase):
        event = TraceEvent("cancelled", phase=phase)
        self._record(event)

    def events(self):
        """Return a copy of all events as dicts."""
        with self._lock:
            return [e.to_dict() for e in self._events]

    def to_json(self):
        """Serialize the full trace to a JSON string."""
        return json.dumps(self.events(), indent=2)

    def to_summary(self):
        """Human-readable one-line-per-event summary."""
        with self._lock:
            return "\n".join(e.to_line() for e in self._events)

    def to_ws_event(self):
        """
        Produce a dict suitable for WebSocket streaming.
        Replaces ad-hoc event dicts in server.py.
        """
        return {
            "type": "pipeline_trace",
            "events": self.events(),
            "summary": self.to_summary(),
        }
