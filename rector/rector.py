"""
RECTOR engine. Wires the full architecture:

  FREE LAYERS (no API calls):
    Workspace Scanner  - file state, project structure, git status
    Task Classifier    - coding / writing / research / analysis
    Stall Detector     - progress tracking, exploit/explore
    Habit Tracker      - learned specialist patterns
    Memory             - prior session state
    Router             - integrates signals, selects specialists

  HAIKU (cheap, always-on):
    5 Sensors          - scope, errors, quality, dependencies, relevance

  SONNET (selective activation):
    6 Specialists      - planner, executor, critic, researcher, debugger, synthesizer

  INTEGRATION (Sonnet):
    2 Tracks           - generative + critical (parallel, cross-talk)
    1 Integrator       - assembles final work product

  OPUS (on-demand):
    Integrator escalates when tracks disagree or complexity is high
"""

import os
import sys
import io
import re
import subprocess
import time
from dataclasses import dataclass, field
from typing import List
from concurrent.futures import ThreadPoolExecutor, as_completed

# fix Windows console encoding
if sys.platform == "win32":
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding="utf-8", errors="replace")

import scanner
import classifier
import stall as stall_mod
import habits as habits_mod
import memory as memory_mod
import router as router_mod
import sensors
import specialists
import tracks
import integrator as integrator_mod
from client import get_usage_stats


# ── Verification Gate ──────────────────────────────────────────────

@dataclass
class VerificationResult:
    """Result from a verification gate between executor and critic."""
    passed: bool
    details: List[str] = field(default_factory=list)
    gate_name: str = ""

    def summary(self):
        status = "PASS" if self.passed else "FAIL"
        lines = [f"[GATE:{self.gate_name}] {status}"]
        for d in self.details:
            lines.append(f"  - {d}")
        return "\n".join(lines)


def _looks_like_python(code_block):
    """Heuristic: does this code block look like Python?"""
    py_markers = ["def ", "import ", "class ", "print(", "if __name__",
                   "for ", "while ", "return ", "self.", "elif ", "except "]
    lines = code_block.strip().split("\n")[:10]
    text = "\n".join(lines).lower()
    return sum(1 for m in py_markers if m.lower() in text) >= 2


def run_verification_gate(mode, executor_output, scanner_results):
    """
    Lightweight, mechanical checks between executor and critic.
    No LLM calls. Returns a VerificationResult.

    mode: code / write / research / analyze
    executor_output: string output from the executor specialist
    scanner_results: dict from scanner.scan() (has project_type, tree, etc.)
    """
    details = []
    passed = True

    if mode == "code":
        # gate 1: if scanner detected a test runner, try running tests
        test_cmd = (scanner_results.get("project_type") or {}).get("test_command")
        if test_cmd:
            try:
                result = subprocess.run(
                    test_cmd.split(),
                    capture_output=True, text=True, timeout=60,
                    cwd=os.path.dirname(os.path.abspath(__file__)),
                )
                if result.returncode != 0:
                    passed = False
                    stderr_short = (result.stderr or result.stdout or "")[:500]
                    details.append(f"Tests failed (exit {result.returncode}): {stderr_short}")
                else:
                    details.append("Tests passed")
            except subprocess.TimeoutExpired:
                details.append("Test run timed out (60s limit)")
                passed = False
            except FileNotFoundError:
                details.append(f"Test command not found: {test_cmd}")
            except Exception as e:
                details.append(f"Test run error: {e}")

        # gate 2: check for syntax errors in Python code blocks in output
        code_blocks = re.findall(
            r"```(?:python|py|javascript|js|typescript|ts)?\n(.*?)```",
            executor_output, re.DOTALL,
        )
        for i, block in enumerate(code_blocks):
            if _looks_like_python(block):
                try:
                    compile(block, f"<code_block_{i}>", "exec")
                except SyntaxError as e:
                    passed = False
                    details.append(
                        f"Syntax error in code block {i}: {e.msg} (line {e.lineno})"
                    )

        if not code_blocks and not test_cmd:
            details.append("No code blocks or test runner detected, skipping code gates")

    elif mode == "research":
        # gate: verify URL/citation formatting
        urls = re.findall(r'https?://[^\s\)>\]"\']+', executor_output)
        malformed = []
        for url in urls:
            if url.endswith("...") or url.endswith(".."):
                malformed.append(url)
            elif url.count("(") != url.count(")"):
                malformed.append(url)
        if malformed:
            passed = False
            for u in malformed[:5]:
                details.append(f"Malformed URL: {u}")
        elif urls:
            details.append(f"{len(urls)} URLs found, all well-formed")
        else:
            details.append("No URLs in output")

        # check for incomplete citations like (Author, )
        incomplete_cites = re.findall(r'\([A-Z][a-z]+,\s*\)', executor_output)
        if incomplete_cites:
            passed = False
            for c in incomplete_cites[:3]:
                details.append(f"Incomplete citation: {c}")

    elif mode == "write":
        # gate: basic coherence checks
        if not executor_output or not executor_output.strip():
            passed = False
            details.append("Executor produced empty output")
        else:
            stripped = executor_output.strip()
            word_count = len(stripped.split())
            if word_count < 10:
                passed = False
                details.append(f"Output suspiciously short ({word_count} words)")
            else:
                details.append(f"Output length: {word_count} words")

            refusal_markers = [
                "i cannot", "i can't", "i'm unable", "as an ai",
                "i don't have access", "i'm not able",
            ]
            lower_out = stripped[:500].lower()
            if any(marker in lower_out for marker in refusal_markers):
                passed = False
                details.append("Output appears to be a refusal rather than content")

    else:
        # analyze mode or unknown: just check non-empty
        if not executor_output or not executor_output.strip():
            passed = False
            details.append("Executor produced empty output")
        else:
            details.append("Output present")

    return VerificationResult(
        passed=passed,
        details=details,
        gate_name=f"{mode}_verification",
    )


# ── Init ───────────────────────────────────────────────────────────

def init(project_dir):
    """Initialize Rector for a project directory. Returns (project_dir, habits_config, memory_config)."""
    project_dir = os.path.abspath(project_dir)
    habits_config = habits_mod.init(project_dir)
    memory_config = memory_mod.init(project_dir)
    return project_dir, habits_config, memory_config


class SpecialistError:
    """Structured wrapper for specialist failures. Not a string, so it won't
    be confused with real output by downstream consumers."""

    def __init__(self, specialist, error, retriable=True):
        self.specialist = specialist
        self.error = str(error)
        self.retriable = retriable
        self.retried = False
        self.is_error = True

    def context_note(self):
        """What downstream specialists see instead of the raw error."""
        return (
            f"[{self.specialist}] encountered an error: {self.error}. "
            f"Proceed without its input."
        )

    def __str__(self):
        return self.context_note()


# Specialists whose failure should abort the pipeline.
_CRITICAL_SPECIALISTS = {"planner"}


def _format_prior_outputs(specialist_outputs):
    """Build prior-output text, substituting context notes for errors."""
    parts = []
    for name, output in specialist_outputs.items():
        if isinstance(output, SpecialistError):
            parts.append(f"[{name}]\n{output.context_note()}")
        else:
            parts.append(f"[{name}]\n{output}")
    return "\n\n".join(parts)


# ── Specialist Outcome Assessment (Task 8) ────────────────────────

def _assess_specialist_outcome(name, output):
    """
    Heuristic assessment of whether a specialist produced useful output.
    Returns True (success) or False (failure).

    Handles SpecialistError objects as automatic failures.
    """
    if isinstance(output, SpecialistError):
        return False

    if not output or not isinstance(output, str) or not output.strip():
        return False

    text = output.strip()

    if name == "planner":
        # success: non-empty plan with numbered steps
        has_numbers = bool(re.search(r'^\s*\d+[\.\):]', text, re.MULTILINE))
        return has_numbers and len(text) > 20

    elif name == "executor":
        # success: no error indicators, non-empty
        error_markers = [
            "error:", "traceback", "exception", "failed to",
            "could not", "unable to", "i cannot", "i can't",
        ]
        lower = text[:1000].lower()
        has_errors = sum(1 for m in error_markers if m in lower) >= 2
        return not has_errors and len(text) > 10

    elif name == "critic":
        # success: produced feedback (even "no issues" counts)
        return len(text) > 5

    elif name == "researcher":
        # success: found information, not just "I couldn't find"
        failure_markers = [
            "i couldn't find", "no results", "unable to find",
            "i could not find", "no information found",
        ]
        lower = text[:500].lower()
        return not any(m in lower for m in failure_markers) and len(text) > 20

    elif name == "debugger":
        # success: identified a root cause
        cause_markers = [
            "root cause", "cause", "because", "due to", "issue is",
            "problem is", "the error", "bug is", "reason",
        ]
        lower = text[:1000].lower()
        return any(m in lower for m in cause_markers) and len(text) > 20

    elif name == "synthesizer":
        # success: produced a coherent combination
        return len(text) > 30

    # unknown specialist: just check non-empty
    return len(text) > 10


# ── Integrator Quality Check (Task 7) ────────────────────────────

def _assess_integrator_quality(response, task, specialist_outputs):
    """
    Quick quality check on the integrator's output.
    Returns True if the response seems adequate, False if it looks stalled.
    """
    if not response or not isinstance(response, str) or not response.strip():
        return False

    text = response.strip()

    # too short to be useful
    if len(text) < 20:
        return False

    # looks like a refusal or error
    refusal_markers = [
        "i cannot", "i can't", "i'm unable", "as an ai",
        "i don't have access",
    ]
    lower = text[:500].lower()
    if any(m in lower for m in refusal_markers):
        return False

    # check if the critic flagged issues
    critic_out = specialist_outputs.get("critic", "")
    if isinstance(critic_out, str) and critic_out.strip():
        critic_lower = critic_out[:500].lower()
        severe_markers = ["critical issue", "major problem", "fundamentally wrong",
                          "completely incorrect", "does not address"]
        if any(m in critic_lower for m in severe_markers):
            return False

    return True


# Max retries for the stall-detector retry loop (so max 3 total passes)
_MAX_STALL_RETRIES = 2


# ── Main Pipeline ──────────────────────────────────────────────────

def run(task, project_dir, debug=False, on_event=None, cancelled_event=None):
    """
    Run a single task through the full Rector pipeline.
    Returns dict with response, metadata, and usage stats.

    on_event: optional callback(dict) for real-time pipeline events.
    cancelled_event: optional threading.Event; if set, pipeline aborts.
    """
    project_dir, habits_config, memory_config = init(project_dir)

    # Cancellation support
    class CancelledError(Exception):
        pass

    def _check_cancel():
        if cancelled_event and cancelled_event.is_set():
            raise CancelledError("Pipeline cancelled")

    try:
        _check_cancel()
    except CancelledError:
        return {"cancelled": True, "response": "[cancelled]", "mode": None, "specialists": {}}

    def emit(event_type, **data):
        event = {"type": event_type, "ts": time.time(), **data}
        if on_event:
            on_event(event)

    # === FREE LAYERS ===

    # 1. Workspace scan
    emit("stage", name="scanner", status="running")
    workspace = scanner.scan(project_dir)
    emit("stage", name="scanner", status="complete",
         files=len(workspace["tree"]),
         languages=workspace["project_type"]["languages"])
    if debug:
        print(f"\n  [SCANNER] {len(workspace['tree'])} files, "
              f"type: {workspace['project_type']['languages']}")

    # 2. Task classification
    emit("stage", name="classifier", status="running")
    classification = classifier.classify(task, workspace["summary"])
    mode = classification["mode"]
    features = classification["features"]
    emit("stage", name="classifier", status="complete",
         mode=mode, features=features)
    if debug:
        print(f"  [CLASSIFIER] mode={mode}, features={features}")

    # 3. Memory
    state = memory_mod.load(memory_config)
    state["session_count"] = state.get("session_count", 0) + 1
    memory_context = memory_mod.get_context_summary(state)
    emit("stage", name="memory", status="complete",
         session_count=state["session_count"])

    # 4. Stall detector (fresh for new tasks)
    stall_state = stall_mod.create()

    # 5. Habits
    habit_data = habits_mod.load(habits_config)

    # 6. Router
    emit("stage", name="router", status="running")
    plan = router_mod.route(classification, workspace, stall_state, habit_data, memory_context)
    emit("stage", name="router", status="complete",
         specialists=plan["specialists"],
         fast_path=plan["use_fast_path"],
         parallel=plan.get("parallel", []))
    if debug:
        print(f"  [ROUTER] specialists={plan['specialists']}, "
              f"fast_path={plan['use_fast_path']}")

    # === SENSORS (skip on fast path) ===
    sensor_results = {}
    sensor_text = ""
    if not plan["use_fast_path"]:
        emit("stage", name="sensors", status="running")
        # build sensor context from available runtime info
        sensor_ctx = {
            "mode": mode,
            "file_list": workspace.get("tree", []),
            "scanner_results": workspace,
        }
        sensor_results = sensors.run_sensors(
            task, workspace["summary"], context=sensor_ctx,
        )
        sensor_text = sensors.format_sensor_output(sensor_results)
        emit("stage", name="sensors", status="complete",
             results=sensor_results)
        if debug:
            print(f"  [SENSORS] {sensor_text}")
    else:
        emit("stage", name="sensors", status="skipped")

    # === SPECIALISTS + INTEGRATION (with stall-detector retry loop) ===

    def _run_specialists_and_integrate(stall_state, force_opus=False, failed_attempts=None):
        """
        Run specialists, tracks, and integrator. Returns (response, specialist_outputs,
        track_results, use_opus).

        failed_attempts: list of prior failed responses to include as context so
                         specialists don't repeat the same approach.
        """
        specialist_outputs = {}
        plan_text = ""
        gate_text = ""
        _sensor_text = sensor_text  # local copy that may be augmented

        # inject failed-attempt context into sensor text
        if failed_attempts:
            fail_ctx = "\n\nPRIOR FAILED ATTEMPTS (do NOT repeat these approaches):\n"
            for i, attempt in enumerate(failed_attempts, 1):
                fail_ctx += f"\n--- Attempt {i} ---\n{attempt[:500]}\n"
            _sensor_text += fail_ctx

        # planner fires first
        if "planner" in plan["specialists"]:
            emit("specialist", name="planner", status="running",
                 model=plan["model_tier"].get("planner", "sonnet"))
            if debug:
                print(f"  [PLANNER] firing ({plan['model_tier'].get('planner', 'sonnet')})")
            try:
                plan_text = specialists.fire(
                    "planner", mode, task, workspace["summary"], memory_context,
                    project_dir=project_dir,
                    tools=plan["tools"].get("planner"),
                    model=plan["model_tier"].get("planner", "sonnet"),
                    sensor_tags=_sensor_text,
                )
                specialist_outputs["planner"] = plan_text
                # Task 8: record planner outcome
                planner_ok = _assess_specialist_outcome("planner", plan_text)
                stall_mod.record_outcome(stall_state, "execution", planner_ok,
                                         f"planner: {'ok' if planner_ok else 'weak output'}")
                emit("specialist", name="planner", status="complete",
                     output=plan_text[:500])
                if debug:
                    print(f"  [PLANNER] {plan_text[:200]}...")
            except Exception as e:
                stall_mod.record_outcome(stall_state, "execution", False,
                                         f"planner crashed: {e}")
                emit("specialist", name="planner", status="error", error=str(e))
                if debug:
                    print(f"  [PLANNER] CRITICAL ERROR: {e}")
                raise RuntimeError(f"Critical specialist 'planner' failed: {e}") from e

        # parallel specialists (researcher alongside executor)
        parallel_specs = set(plan.get("parallel", []))
        sequential_specs = [
            s for s in plan["specialists"]
            if s != "planner" and s not in parallel_specs
        ]

        def _fire_specialist(spec_name, prior_text=""):
            model = plan["model_tier"].get(spec_name, "sonnet")
            emit("specialist", name=spec_name, status="running", model=model)
            if debug:
                print(f"  [{spec_name.upper()}] firing")
            try:
                result = specialists.fire(
                    spec_name, mode, task, workspace["summary"], memory_context,
                    project_dir=project_dir,
                    tools=plan["tools"].get(spec_name),
                    model=model,
                    plan=plan_text, prior_outputs=prior_text, sensor_tags=_sensor_text,
                )
                specialist_outputs[spec_name] = result
                # Task 8: record outcome
                spec_ok = _assess_specialist_outcome(spec_name, result)
                stall_mod.record_outcome(stall_state, "execution", spec_ok,
                                         f"{spec_name}: {'ok' if spec_ok else 'weak output'}")
                emit("specialist", name=spec_name, status="complete",
                     output=result[:500])
                if debug:
                    print(f"  [{spec_name.upper()}] {result[:200]}...")
            except Exception as e:
                err = SpecialistError(spec_name, e)
                stall_mod.record_outcome(stall_state, "execution", False,
                                         f"{spec_name} crashed: {e}")
                if spec_name in _CRITICAL_SPECIALISTS:
                    emit("specialist", name=spec_name, status="error", error=str(e))
                    raise RuntimeError(f"Critical specialist '{spec_name}' failed: {e}") from e
                if debug:
                    print(f"  [{spec_name.upper()}] ERROR: {e}, retrying once...")
                emit("specialist", name=spec_name, status="retrying", error=str(e))
                try:
                    result = specialists.fire(
                        spec_name, mode, task, workspace["summary"], memory_context,
                        project_dir=project_dir,
                        tools=plan["tools"].get(spec_name),
                        model=model,
                        plan=plan_text, prior_outputs=prior_text, sensor_tags=_sensor_text,
                    )
                    specialist_outputs[spec_name] = result
                    spec_ok = _assess_specialist_outcome(spec_name, result)
                    stall_mod.record_outcome(stall_state, "execution", spec_ok,
                                             f"{spec_name} retry: {'ok' if spec_ok else 'weak'}")
                    emit("specialist", name=spec_name, status="complete",
                         output=result[:500])
                    if debug:
                        print(f"  [{spec_name.upper()}] retry succeeded")
                except Exception as e2:
                    err.retried = True
                    err.error = str(e2)
                    specialist_outputs[spec_name] = err
                    stall_mod.record_outcome(stall_state, "execution", False,
                                             f"{spec_name} retry failed: {e2}")
                    emit("specialist", name=spec_name, status="error",
                         error=str(e2))
                    if debug:
                        print(f"  [{spec_name.upper()}] retry failed, skipping: {e2}")

        def _run_gate_if_needed():
            """Run verification gate after executor, return gate summary text."""
            nonlocal gate_text
            nonlocal _sensor_text
            executor_out = specialist_outputs.get("executor", "")
            if isinstance(executor_out, str) and executor_out:
                gate_result = run_verification_gate(mode, executor_out, workspace)
                gate_text = gate_result.summary()
                emit("stage", name="verification_gate", status="complete",
                     passed=gate_result.passed, details=gate_result.details)
                if debug:
                    print(f"  [GATE] {gate_text}")
                if not gate_result.passed:
                    _sensor_text += f"\n\nVERIFICATION GATE:\n{gate_text}"

        # fire parallel specialists alongside the first sequential one
        if parallel_specs and sequential_specs:
            first_sequential = sequential_specs[0]
            rest_sequential = sequential_specs[1:]

            with ThreadPoolExecutor(max_workers=len(parallel_specs) + 1) as pool:
                futures = {}
                prior_text = _format_prior_outputs(specialist_outputs)

                emit("specialist", name=first_sequential, status="running",
                     model=plan["model_tier"].get(first_sequential, "sonnet"))
                futures[pool.submit(
                    specialists.fire,
                    first_sequential, mode, task, workspace["summary"], memory_context,
                    project_dir=project_dir,
                    tools=plan["tools"].get(first_sequential),
                    model=plan["model_tier"].get(first_sequential, "sonnet"),
                    plan=plan_text, prior_outputs=prior_text, sensor_tags=_sensor_text,
                )] = first_sequential

                for spec_name in parallel_specs:
                    if spec_name in plan["specialists"]:
                        emit("specialist", name=spec_name, status="running",
                             model=plan["model_tier"].get(spec_name, "sonnet"))
                        futures[pool.submit(
                            specialists.fire,
                            spec_name, mode, task, workspace["summary"], memory_context,
                            project_dir=project_dir,
                            tools=plan["tools"].get(spec_name),
                            model=plan["model_tier"].get(spec_name, "sonnet"),
                            plan=plan_text, sensor_tags=_sensor_text,
                        )] = spec_name

                for future in as_completed(futures):
                    name = futures[future]
                    try:
                        result = future.result()
                        specialist_outputs[name] = result
                        # Task 8: record outcome for parallel specialists
                        spec_ok = _assess_specialist_outcome(name, result)
                        stall_mod.record_outcome(stall_state, "execution", spec_ok,
                                                 f"{name}: {'ok' if spec_ok else 'weak output'}")
                        emit("specialist", name=name, status="complete",
                             output=result[:500])
                        if debug:
                            print(f"  [{name.upper()}] {result[:200]}...")
                    except Exception as e:
                        stall_mod.record_outcome(stall_state, "execution", False,
                                                 f"{name} crashed: {e}")
                        if name in _CRITICAL_SPECIALISTS:
                            emit("specialist", name=name, status="error", error=str(e))
                            raise RuntimeError(f"Critical specialist '{name}' failed: {e}") from e
                        err = SpecialistError(name, e, retriable=False)
                        specialist_outputs[name] = err
                        emit("specialist", name=name, status="error",
                             error=str(e))
                        if debug:
                            print(f"  [{name.upper()}] ERROR (skipped): {e}")

            # verification gate between executor and remaining specialists (critic)
            _run_gate_if_needed()

            for spec_name in rest_sequential:
                prior_text = _format_prior_outputs(specialist_outputs)
                if gate_text:
                    prior_text += f"\n\nVERIFICATION GATE:\n{gate_text}"
                _fire_specialist(spec_name, prior_text)
        else:
            # all sequential: insert gate between executor and critic
            executor_fired = False
            for spec_name in sequential_specs:
                if executor_fired and spec_name == "critic":
                    _run_gate_if_needed()

                prior_text = _format_prior_outputs(specialist_outputs)
                if gate_text:
                    prior_text += f"\n\nVERIFICATION GATE:\n{gate_text}"
                _fire_specialist(spec_name, prior_text)

                if spec_name == "executor":
                    executor_fired = True

        # === RE-RUN SENSORS with enriched context (if not fast path) ===
        if not plan["use_fast_path"] and specialist_outputs:
            executor_out = specialist_outputs.get("executor", "")
            if isinstance(executor_out, SpecialistError):
                executor_out = ""
            sensor_ctx = {
                "mode": mode,
                "file_list": workspace.get("tree", []),
                "scanner_results": workspace,
                "executor_output": executor_out if isinstance(executor_out, str) else "",
                "task_decomposition": plan_text,
            }
            if gate_text:
                sensor_ctx["error_output"] = gate_text
            enriched_sensors = sensors.run_sensors(
                task, workspace["summary"],
                specialist_outputs=executor_out if isinstance(executor_out, str) else "",
                context=sensor_ctx,
            )
            sensor_results.update(enriched_sensors)

        # === INTEGRATION TRACKS (skip on fast path) ===
        track_results = {"generative": "", "critical": "", "tension": 0.0}

        if plan["use_tracks"]:
            emit("stage", name="tracks", status="running")
            if debug:
                print("  [TRACKS] running generative + critical")
            track_results = tracks.run_tracks(
                task, workspace["summary"], specialist_outputs, _sensor_text,
            )
            emit("stage", name="tracks", status="complete",
                 tension=track_results["tension"])
            if debug:
                print(f"  [TRACKS] tension={track_results['tension']:.2f}")
        else:
            emit("stage", name="tracks", status="skipped")

        # === INTEGRATOR ===
        use_opus = force_opus or integrator_mod.should_escalate(track_results, stall_state)
        int_model = "opus" if use_opus else "sonnet"
        emit("stage", name="integrator", status="running",
             model=int_model, escalated=use_opus)
        if debug:
            print(f"  [INTEGRATOR] using {'OPUS (escalated)' if use_opus else 'SONNET'}")

        int_tools = plan["tools"].get("executor")

        response = integrator_mod.integrate(
            task, workspace["summary"], track_results, specialist_outputs,
            tools=int_tools, model=int_model, project_dir=project_dir,
        )
        emit("stage", name="integrator", status="complete")

        return response, specialist_outputs, track_results, use_opus

    # === STALL-DETECTOR RETRY LOOP (Task 7) ===
    failed_attempts = []
    force_opus = False

    for pass_num in range(_MAX_STALL_RETRIES + 1):
        _check_cancel()

        if pass_num > 0:
            emit("stage", name="stall_retry", status="running",
                 pass_number=pass_num + 1, force_opus=force_opus)
            if debug:
                print(f"  [STALL] retry pass {pass_num + 1}/{_MAX_STALL_RETRIES + 1}"
                      f"{' (opus escalated)' if force_opus else ''}")

        response, specialist_outputs, track_results, use_opus = \
            _run_specialists_and_integrate(
                stall_state, force_opus=force_opus,
                failed_attempts=failed_attempts if failed_attempts else None,
            )

        # Assess integrator quality and record to stall detector
        quality_ok = _assess_integrator_quality(response, task, specialist_outputs)
        stall_mod.record_outcome(
            stall_state, "execution", quality_ok,
            f"integrator pass {pass_num + 1}: {'ok' if quality_ok else 'low quality'}"
        )

        # If quality is fine, or we've exhausted retries, break out
        if quality_ok or pass_num >= _MAX_STALL_RETRIES:
            if not quality_ok and debug:
                print(f"  [STALL] quality still low after {pass_num + 1} passes, accepting result")
            break

        # Check stall detector for recommendations
        if not stall_mod.is_stalled(stall_state):
            # not stalled yet despite low quality; record the strategy and break
            break

        recs = stall_mod.get_recommendations(stall_state)
        stall_mod.record_strategy(stall_state, f"retry_pass_{pass_num + 1}")

        if debug:
            print(f"  [STALL] stalled, recommendations: {recs}")

        emit("stage", name="stall_retry", status="triggered",
             recommendations=recs, pass_number=pass_num + 1)

        # Save failed attempt for context
        failed_attempts.append(response if isinstance(response, str) else "")

        # Check if we should escalate to opus
        if "escalate_model" in recs:
            force_opus = True

    # === STATE SAVE ===
    _CLI_ERROR_PREFIXES = ("CLI failed", "CLI error", "CLI timed out", "Circuit breaker OPEN", "Critical specialist")
    had_specialist_errors = any(isinstance(v, SpecialistError) for v in specialist_outputs.values())
    response_empty = not response or not response.strip()
    response_is_cli_error = response.lstrip().startswith(_CLI_ERROR_PREFIXES) if response else False
    success = not had_specialist_errors and not response_empty and not response_is_cli_error

    memory_mod.record_task(state, task, mode, success, response[:300])
    memory_mod.save(memory_config, state)

    habits_mod.record(habits_config, habit_data, mode, features, list(specialist_outputs.keys()), success)

    usage = get_usage_stats()

    # Build trace from events if available
    trace = [e for e in getattr(run, '_events', [])] if hasattr(run, '_events') else []

    result = {
        "response": response,
        "mode": mode,
        "specialists": list(specialist_outputs.keys()),
        "escalated": use_opus,
        "tension": track_results.get("tension", 0.0),
        "fast_path": plan["use_fast_path"],
        "stall_retries": len(failed_attempts),
        "usage": usage,
        "trace": trace,
    }
    emit("result", **result)
    return result


def main():
    import argparse

    parser = argparse.ArgumentParser(description="RECTOR: Adaptive Multi-Agent Task Orchestrator")
    parser.add_argument("task", nargs="?", help="Task description")
    parser.add_argument("-d", "--dir", default=".", help="Project directory (default: current)")
    parser.add_argument("--debug", action="store_true", help="Show all layers firing")
    parser.add_argument("-i", "--interactive", action="store_true", help="Interactive mode (REPL)")
    parser.add_argument("--gui", action="store_true", help="Launch web GUI")
    parser.add_argument("--port", type=int, default=8420, help="GUI server port (default: 8420)")
    args = parser.parse_args()

    if args.gui:
        from server import launch
        launch(project_dir=os.path.abspath(args.dir), port=args.port, debug=args.debug)
        return

    project_dir = os.path.abspath(args.dir)

    print("=" * 60)
    print("  RECTOR")
    print("  Adaptive Multi-Agent Task Orchestrator")
    print()
    print(f"  Project: {os.path.basename(project_dir)}")
    print(f"  Modes: code | write | research | analyze")
    print()
    if args.interactive:
        print("  Commands:")
        print("    debug  - toggle debug mode")
        print("    scan   - show workspace state")
        print("    stats  - show usage stats")
        print("    quit   - exit")
    print("=" * 60)
    print()

    if args.interactive:
        debug = args.debug
        while True:
            try:
                task = input("\ntask: ").strip()
            except (EOFError, KeyboardInterrupt):
                print("\nRECTOR done.")
                break

            if not task:
                continue
            if task == "quit":
                print("RECTOR done.")
                break
            if task == "debug":
                debug = not debug
                print(f"  [debug: {'ON' if debug else 'OFF'}]")
                continue
            if task == "scan":
                ws = scanner.scan(project_dir)
                print(ws["summary"])
                continue
            if task == "stats":
                print(f"  {get_usage_stats()}")
                continue

            try:
                result = run(task, project_dir, debug=debug)
                tag = "+" if result["escalated"] else ""
                mode_tag = result["mode"].upper()
                print(f"\n[{mode_tag}{tag}] {result['response']}")
                print(f"\n  (specialists: {', '.join(result['specialists'])} | "
                      f"fast_path: {result['fast_path']} | "
                      f"calls: {result['usage']['total']})")
            except Exception as e:
                print(f"\n  [error: {e}]")
                if debug:
                    import traceback
                    traceback.print_exc()

    elif args.task:
        try:
            result = run(args.task, project_dir, debug=args.debug)
            print(result["response"])
        except Exception as e:
            print(f"Error: {e}", file=sys.stderr)
            sys.exit(1)
    else:
        parser.print_help()


if __name__ == "__main__":
    main()
