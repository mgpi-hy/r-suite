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


def init(project_dir):
    """Initialize Rector for a project directory."""
    project_dir = os.path.abspath(project_dir)
    habits_mod.init(project_dir)
    memory_mod.init(project_dir)
    return project_dir


def run(task, project_dir, debug=False):
    """
    Run a single task through the full Rector pipeline.
    Returns dict with response, metadata, and usage stats.
    """
    project_dir = init(project_dir)

    # === FREE LAYERS ===

    # 1. Workspace scan
    workspace = scanner.scan(project_dir)
    if debug:
        print(f"\n  [SCANNER] {len(workspace['tree'])} files, "
              f"type: {workspace['project_type']['languages']}")

    # 2. Task classification
    classification = classifier.classify(task, workspace["summary"])
    mode = classification["mode"]
    features = classification["features"]
    if debug:
        print(f"  [CLASSIFIER] mode={mode}, features={features}")

    # 3. Memory
    state = memory_mod.load()
    state["session_count"] = state.get("session_count", 0) + 1
    memory_context = memory_mod.get_context_summary(state)

    # 4. Stall detector (fresh for new tasks)
    stall_state = stall_mod.create()

    # 5. Habits
    habit_data = habits_mod.load()

    # 6. Router
    plan = router_mod.route(classification, workspace, stall_state, habit_data, memory_context)
    if debug:
        print(f"  [ROUTER] specialists={plan['specialists']}, "
              f"fast_path={plan['use_fast_path']}")

    # === SENSORS (skip on fast path) ===
    sensor_results = {}
    sensor_text = ""
    if not plan["use_fast_path"]:
        sensor_results = sensors.run_sensors(task, workspace["summary"])
        sensor_text = sensors.format_sensor_output(sensor_results)
        if debug:
            print(f"  [SENSORS] {sensor_text}")

    # === SPECIALISTS ===
    specialist_outputs = {}
    plan_text = ""

    # planner fires first
    if "planner" in plan["specialists"]:
        if debug:
            print(f"  [PLANNER] firing ({plan['model_tier'].get('planner', 'sonnet')})")
        plan_text = specialists.fire(
            "planner", mode, task, workspace["summary"], memory_context,
            tools=plan["tools"].get("planner"),
            model=plan["model_tier"].get("planner", "sonnet"),
            sensor_tags=sensor_text,
        )
        specialist_outputs["planner"] = plan_text
        if debug:
            print(f"  [PLANNER] {plan_text[:200]}...")

    # parallel specialists (researcher alongside executor)
    parallel_specs = set(plan.get("parallel", []))
    sequential_specs = [
        s for s in plan["specialists"]
        if s != "planner" and s not in parallel_specs
    ]

    # fire parallel specialists alongside the first sequential one
    if parallel_specs and sequential_specs:
        first_sequential = sequential_specs[0]
        rest_sequential = sequential_specs[1:]

        with ThreadPoolExecutor(max_workers=len(parallel_specs) + 1) as pool:
            futures = {}

            # sequential first (usually executor)
            prior_text = "\n\n".join(
                f"[{n}]\n{o}" for n, o in specialist_outputs.items()
            )
            futures[pool.submit(
                specialists.fire,
                first_sequential, mode, task, workspace["summary"], memory_context,
                tools=plan["tools"].get(first_sequential),
                model=plan["model_tier"].get(first_sequential, "sonnet"),
                plan=plan_text, prior_outputs=prior_text, sensor_tags=sensor_text,
            )] = first_sequential

            # parallel specialists
            for spec_name in parallel_specs:
                if spec_name in plan["specialists"]:
                    futures[pool.submit(
                        specialists.fire,
                        spec_name, mode, task, workspace["summary"], memory_context,
                        tools=plan["tools"].get(spec_name),
                        model=plan["model_tier"].get(spec_name, "sonnet"),
                        plan=plan_text, sensor_tags=sensor_text,
                    )] = spec_name

            for future in as_completed(futures):
                name = futures[future]
                try:
                    result = future.result()
                    specialist_outputs[name] = result
                    if debug:
                        print(f"  [{name.upper()}] {result[:200]}...")
                except Exception as e:
                    specialist_outputs[name] = f"ERROR: {e}"
                    if debug:
                        print(f"  [{name.upper()}] ERROR: {e}")

        # remaining sequential specialists
        for spec_name in rest_sequential:
            prior_text = "\n\n".join(
                f"[{n}]\n{o}" for n, o in specialist_outputs.items()
            )
            if debug:
                print(f"  [{spec_name.upper()}] firing")
            try:
                result = specialists.fire(
                    spec_name, mode, task, workspace["summary"], memory_context,
                    tools=plan["tools"].get(spec_name),
                    model=plan["model_tier"].get(spec_name, "sonnet"),
                    plan=plan_text, prior_outputs=prior_text, sensor_tags=sensor_text,
                )
                specialist_outputs[spec_name] = result
                if debug:
                    print(f"  [{spec_name.upper()}] {result[:200]}...")
            except Exception as e:
                specialist_outputs[spec_name] = f"ERROR: {e}"
                if debug:
                    print(f"  [{spec_name.upper()}] ERROR: {e}")
    else:
        # all sequential
        for spec_name in sequential_specs:
            prior_text = "\n\n".join(
                f"[{n}]\n{o}" for n, o in specialist_outputs.items()
            )
            if debug:
                print(f"  [{spec_name.upper()}] firing")
            try:
                result = specialists.fire(
                    spec_name, mode, task, workspace["summary"], memory_context,
                    tools=plan["tools"].get(spec_name),
                    model=plan["model_tier"].get(spec_name, "sonnet"),
                    plan=plan_text, prior_outputs=prior_text, sensor_tags=sensor_text,
                )
                specialist_outputs[spec_name] = result
                if debug:
                    print(f"  [{spec_name.upper()}] {result[:200]}...")
            except Exception as e:
                specialist_outputs[spec_name] = f"ERROR: {e}"
                if debug:
                    print(f"  [{spec_name.upper()}] ERROR: {e}")

    # === INTEGRATION TRACKS (skip on fast path) ===
    track_results = {"generative": "", "critical": "", "tension": 0.0}

    if plan["use_tracks"]:
        if debug:
            print("  [TRACKS] running generative + critical")
        track_results = tracks.run_tracks(
            task, workspace["summary"], specialist_outputs, sensor_text,
        )
        if debug:
            print(f"  [TRACKS] tension={track_results['tension']:.2f}")

    # === INTEGRATOR ===
    # determine model
    use_opus = integrator_mod.should_escalate(track_results, stall_state)
    int_model = "opus" if use_opus else "sonnet"
    if debug:
        print(f"  [INTEGRATOR] using {'OPUS (escalated)' if use_opus else 'SONNET'}")

    # integrator gets executor's tools so it can do final adjustments
    int_tools = plan["tools"].get("executor")

    if plan["use_fast_path"]:
        # fast path: integrator gets specialist outputs directly, no tracks
        response = integrator_mod.integrate(
            task, workspace["summary"], track_results, specialist_outputs,
            tools=int_tools, model=int_model,
        )
    else:
        response = integrator_mod.integrate(
            task, workspace["summary"], track_results, specialist_outputs,
            tools=int_tools, model=int_model,
        )

    # === STATE SAVE ===
    success = "ERROR" not in response[:50]  # rough heuristic
    memory_mod.record_task(state, task, mode, success, response[:300])
    memory_mod.save(state)

    habits_mod.record(habit_data, mode, features, list(specialist_outputs.keys()), success)

    usage = get_usage_stats()

    return {
        "response": response,
        "mode": mode,
        "specialists": list(specialist_outputs.keys()),
        "escalated": use_opus,
        "tension": track_results.get("tension", 0.0),
        "fast_path": plan["use_fast_path"],
        "usage": usage,
    }


def main():
    import argparse

    parser = argparse.ArgumentParser(description="RECTOR: Adaptive Multi-Agent Task Orchestrator")
    parser.add_argument("task", nargs="?", help="Task description")
    parser.add_argument("-d", "--dir", default=".", help="Project directory (default: current)")
    parser.add_argument("--debug", action="store_true", help="Show all layers firing")
    parser.add_argument("-i", "--interactive", action="store_true", help="Interactive mode (REPL)")
    args = parser.parse_args()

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
