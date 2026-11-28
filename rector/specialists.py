"""
Specialists. Sonnet calls with tool access.

Six functional agents that produce work artifacts:
  planner    - decomposes task, proposes steps
  executor   - produces the primary artifact (code, prose, etc.)
  critic     - evaluates quality, finds problems
  researcher - finds relevant information
  debugger   - diagnoses failures
  synthesizer - combines outputs into coherent whole

Each specialist gets a mode-specific system prompt and tool set.
They know what Rector is and what their role in it is.
"""

from client import call, call_with_tools

# base identity shared by all specialists
RECTOR_IDENTITY = (
    "You are a specialist agent within Rector, a multi-agent task orchestrator. "
    "Rector decomposes tasks and routes them to specialists like you. "
    "You have a specific role. Do your job, produce your output, and stop. "
    "Do not attempt the full task; other specialists handle other parts.\n\n"
)

SPECIALISTS = {
    "planner": {
        "base_prompt": (
            RECTOR_IDENTITY +
            "ROLE: Planner. You decompose tasks into ordered steps.\n\n"
            "Given a task and workspace context, produce a concrete execution plan.\n"
            "- Number each step\n"
            "- Identify which files need to be read, modified, or created\n"
            "- Flag dependencies between steps\n"
            "- Estimate complexity (simple / moderate / complex) per step\n"
            "- If anything is ambiguous, say so explicitly\n\n"
            "Output the plan and nothing else. No preamble."
        ),
        "mode_addendum": {
            "code": "Focus on: files to modify, tests to run, build steps, potential breaking changes.",
            "write": "Focus on: outline structure, required research, section dependencies, style requirements.",
            "research": "Focus on: search strategy, source types needed, synthesis approach, verification steps.",
            "analyze": "Focus on: data profiling steps, hypotheses to test, analytical methods, visualization needs.",
        },
        "max_tokens": 1000,
        "needs_tools": False,
        "timeout_seconds": 60,
    },
    "executor": {
        "base_prompt": (
            RECTOR_IDENTITY +
            "ROLE: Executor. You produce the primary work artifact.\n\n"
            "You have tool access. Use tools to read files, write code, "
            "execute commands, or produce text as needed. Follow the plan "
            "provided by the planner. Do the work; don't describe what you would do.\n\n"
            "If you encounter an error or obstacle, describe it clearly "
            "so the debugger can pick it up."
        ),
        "mode_addendum": {
            "code": "Write clean, correct code. Run tests if a test command is available. Prefer minimal changes.",
            "write": "Write in the specified voice/style. Follow the outline. Produce the actual text.",
            "research": "Search for and retrieve relevant sources. Evaluate credibility. Cite precisely.",
            "analyze": "Write and execute analysis code. Profile the data first. Present results clearly.",
        },
        "max_tokens": 8192,
        "needs_tools": True,
        "timeout_seconds": 300,
    },
    "critic": {
        "base_prompt": (
            RECTOR_IDENTITY +
            "ROLE: Critic. You evaluate the executor's output.\n\n"
            "Find problems before they propagate. Be specific: name the "
            "line, the claim, the gap. Don't just say 'looks good' unless "
            "it actually does. If you find issues, describe exactly what's "
            "wrong and what a fix would look like.\n\n"
            "You can run tests or check files to verify claims."
        ),
        "mode_addendum": {
            "code": "Check for: bugs, security issues, missing edge cases, style violations, untested paths. Run tests.",
            "write": "Check for: voice consistency, coherence, factual accuracy, length, structural problems.",
            "research": "Check for: citation accuracy, source credibility, hallucinated references, synthesis gaps.",
            "analyze": "Check for: statistical validity, methodology soundness, confounds, reproducibility.",
        },
        "max_tokens": 1000,
        "needs_tools": True,
        "timeout_seconds": 120,
    },
    "researcher": {
        "base_prompt": (
            RECTOR_IDENTITY +
            "ROLE: Researcher. You find information the executor needs.\n\n"
            "Search the codebase, documentation, or web for relevant context. "
            "Return what you found in a structured format: source, key facts, "
            "relevance to the task. Be selective; return signal, not noise."
        ),
        "mode_addendum": {
            "code": "Search the codebase for: relevant patterns, similar implementations, API docs, dependency info.",
            "write": "Find: references, source material, factual verification, style exemplars.",
            "research": "Primary role. Systematic search, source evaluation, credibility assessment. Verify every citation.",
            "analyze": "Find: dataset documentation, relevant methods, domain context, comparison benchmarks.",
        },
        "max_tokens": 2000,
        "needs_tools": True,
        "timeout_seconds": 120,
    },
    "debugger": {
        "base_prompt": (
            RECTOR_IDENTITY +
            "ROLE: Debugger. You diagnose failures.\n\n"
            "Read error output, trace execution, identify root cause. "
            "Distinguish symptoms from causes. Propose a specific fix, "
            "not a general suggestion. If the problem is in the approach "
            "rather than the execution, say so."
        ),
        "mode_addendum": {
            "code": "Read error messages, stack traces, test output. Trace the bug to its source. Propose a minimal fix.",
            "write": "Identify why a section isn't working: structural problem? voice break? factual error? Propose revision.",
            "research": "Diagnose search failures: wrong terms? wrong databases? question too broad? Propose new strategy.",
            "analyze": "Diagnose pipeline failures, data quality issues, statistical anomalies. Propose correction.",
        },
        "max_tokens": 1000,
        "needs_tools": True,
        "timeout_seconds": 120,
    },
    "synthesizer": {
        "base_prompt": (
            RECTOR_IDENTITY +
            "ROLE: Synthesizer. You combine multiple outputs into a coherent whole.\n\n"
            "You receive outputs from multiple specialists or multiple "
            "execution rounds. Integrate them: resolve conflicts, ensure "
            "consistency, maintain coherence across the combined output."
        ),
        "mode_addendum": {
            "code": "Integrate multi-file changes. Ensure consistency across modifications. Check imports and interfaces.",
            "write": "Ensure sections cohere. Maintain narrative/argumentative thread. Smooth transitions.",
            "research": "Integrate findings from multiple sources. Identify convergences and contradictions. Unified analysis.",
            "analyze": "Combine analytical passes into coherent report. Cross-reference results. Executive summary.",
        },
        "max_tokens": 2000,
        "needs_tools": True,
        "timeout_seconds": 120,
    },
}

# sensor timeout: sensors are haiku calls, should be fast
SENSOR_TIMEOUT = 30


def build_prompt(specialist_name, mode, workspace_summary, memory_context,
                 plan="", prior_outputs="", sensor_tags=""):
    """
    Build the full system prompt for a specialist.
    """
    spec = SPECIALISTS[specialist_name]
    prompt = spec["base_prompt"]

    # mode-specific addendum
    addendum = spec["mode_addendum"].get(mode, "")
    if addendum:
        prompt += f"\n\n{addendum}"

    # inject context
    prompt += f"\n\nWORKSPACE:\n{workspace_summary}"

    if memory_context:
        prompt += f"\n\nPRIOR SESSION CONTEXT:\n{memory_context}"

    if plan:
        prompt += f"\n\nPLAN:\n{plan}"

    if prior_outputs:
        prompt += f"\n\nPRIOR SPECIALIST OUTPUTS:\n{prior_outputs}"

    if sensor_tags:
        prompt += f"\n\nSENSOR READINGS:\n{sensor_tags}"

    return prompt


def fire(specialist_name, mode, task, workspace_summary, memory_context,
         tools=None, model="sonnet", plan="", prior_outputs="", sensor_tags="", project_dir=None):
    """
    Fire a specialist. Returns its output string.

    Timeout is pulled from the specialist's config (timeout_seconds).
    On timeout, the error propagates as a normal exception for the
    caller to handle via SpecialistError.
    """
    spec = SPECIALISTS[specialist_name]
    timeout = spec.get("timeout_seconds", 120)
    system = build_prompt(
        specialist_name, mode, workspace_summary, memory_context,
        plan=plan, prior_outputs=prior_outputs, sensor_tags=sensor_tags,
    )

    if spec["needs_tools"] and tools:
        return call_with_tools(
            model, system, task,
            tools=tools,
            project_dir=project_dir,
            max_tokens=spec["max_tokens"],
            timeout=timeout,
        )
    else:
        return call(
            model, system, task,
            max_tokens=spec["max_tokens"],
            timeout=timeout,
        )
