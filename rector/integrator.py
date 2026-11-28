"""
Integrator. Final assembly of work product.

Receives integration track outputs and specialist artifacts.
Produces the actual deliverable: code changes, written text,
research synthesis, or analytical report.

Sonnet by default. Escalates to Opus when tracks disagree
(high tension) or task complexity warrants it.
"""

from client import call, call_with_tools


INTEGRATOR_PROMPT = """You are the integrator within Rector, a multi-agent orchestrator.

Multiple specialists have worked on this task. Two integration tracks
(generative and critical) have evaluated their outputs. Your job:
produce the final deliverable.

You are the only layer that produces output the user sees. Everything
below you was internal processing. Assemble the best possible result.

RULES:
- If the tracks agree, integrate smoothly.
- If the tracks disagree, use your judgment. The critical track's
  concerns should be addressed, but not at the cost of paralysis.
- Produce the actual work product, not a summary of what was discussed.
- If using tools, do the work (write the file, run the test, etc.).
- If the task is impossible or blocked, say so directly with specifics.

TASK: {task}

WORKSPACE:
{workspace}

GENERATIVE TRACK:
{generative}

CRITICAL TRACK:
{critical}

SPECIALIST OUTPUTS:
{specialist_outputs}"""


def integrate(task, workspace_summary, track_results, specialist_outputs,
              tools=None, model="sonnet", project_dir=None):
    """
    Produce the final output. Returns the integrator's response string.
    """
    outputs_text = specialist_outputs if isinstance(specialist_outputs, str) else "\n\n".join(
        f"[{name}]\n{output}" for name, output in specialist_outputs.items()
    )

    system = INTEGRATOR_PROMPT.format(
        task=task,
        workspace=workspace_summary,
        generative=track_results.get("generative", "(no generative assessment)"),
        critical=track_results.get("critical", "(no critical assessment)"),
        specialist_outputs=outputs_text,
    )

    if tools:
        return call_with_tools(model, system, task, tools=tools, max_tokens=8192, project_dir=project_dir)
    else:
        return call(model, system, task, max_tokens=4096)


def should_escalate(track_results, stall_state=None):
    """
    Decide if integrator should use Opus instead of Sonnet.

    Escalation triggers:
    - High tension between tracks (> 0.6)
    - Stall detector in tonic mode with low momentum
    """
    tension = track_results.get("tension", 0.0)
    score = tension * 2.0  # tension is the primary signal

    if stall_state:
        if stall_state.get("mode") == "tonic":
            score += 0.5
        if stall_state.get("momentum", 0.5) < 0.2:
            score += 0.5

    return score >= 1.2
