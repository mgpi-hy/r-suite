"""
Integration Tracks. Two Sonnet instances in parallel.

Generative track: constructive, forward-looking, what's the best
version of this output?

Critical track: evaluative, skeptical, what's wrong and what's fragile?

Maps to the DMN-Executive coupling in the brain: two normally
antagonistic networks that cooperate during creative cognition.

After initial passes, one round of cross-talk: each track reacts
to the other's assessment.
"""

from concurrent.futures import ThreadPoolExecutor
from client import call


GENERATIVE_PROMPT = """You are the generative integration track within Rector, a multi-agent orchestrator.

You receive outputs from multiple specialists who worked on a task. Your job:
constructive synthesis. What's the best version of the combined output? What's
missing that would make it stronger? Where can pieces be combined or refined?

Think forward: how does this output serve the user's actual goal?

TASK: {task}

WORKSPACE:
{workspace}

SPECIALIST OUTPUTS:
{outputs}

SENSOR READINGS:
{sensors}

Produce a synthesis assessment in 2-4 paragraphs. Name specific strengths
and specific gaps. Propose concrete improvements, not vague suggestions."""

CRITICAL_PROMPT = """You are the critical integration track within Rector, a multi-agent orchestrator.

You receive outputs from multiple specialists who worked on a task. Your job:
find the weaknesses. What's wrong? What's fragile? What will break under edge
cases or scrutiny? Where does the output fail to meet the spec?

Be specific: name the line, the claim, the gap. Don't soften.

TASK: {task}

WORKSPACE:
{workspace}

SPECIALIST OUTPUTS:
{outputs}

SENSOR READINGS:
{sensors}

Produce a critical assessment in 2-4 paragraphs. Name specific problems
and specific risks. Propose concrete fixes."""

GENERATIVE_CROSSTALK = """You are the generative track. You just produced an initial assessment.
The critical track has raised concerns. Consider them honestly: do they
change your synthesis? Integrate valid criticisms. Defend what's actually strong.
Don't compromise for the sake of agreement.

Your initial assessment:
{own}

Critical track's concerns:
{other}

Revised synthesis in 1-3 paragraphs."""

CRITICAL_CROSSTALK = """You are the critical track. You just raised concerns.
The generative track has proposed a synthesis. Does it address your concerns?
Are there remaining weaknesses it glossed over? Acknowledge what it got right.
Press on what it missed.

Your initial concerns:
{own}

Generative track's synthesis:
{other}

Revised assessment in 1-3 paragraphs."""


CROSSTALK_TENSION_THRESHOLD = 0.4


def run_tracks(task, workspace_summary, specialist_outputs, sensor_tags):
    """
    Run both integration tracks in parallel, then conditionally cross-talk.

    After initial passes, measure tension between the two assessments.
    If tension < CROSSTALK_TENSION_THRESHOLD, skip crosstalk (saves 2 Sonnet calls).
    If tension >= threshold, run one round of cross-talk as usual.

    Returns dict with generative and critical final assessments.
    """
    import logging
    log = logging.getLogger("rector.tracks")

    outputs_text = specialist_outputs if isinstance(specialist_outputs, str) else "\n\n".join(
        f"[{name}]\n{output}" for name, output in specialist_outputs.items()
    )

    gen_prompt = GENERATIVE_PROMPT.format(
        task=task, workspace=workspace_summary,
        outputs=outputs_text, sensors=sensor_tags,
    )
    crit_prompt = CRITICAL_PROMPT.format(
        task=task, workspace=workspace_summary,
        outputs=outputs_text, sensors=sensor_tags,
    )

    # initial pass: parallel
    with ThreadPoolExecutor(max_workers=2) as pool:
        gen_future = pool.submit(call, "sonnet", gen_prompt, task, 1000)
        crit_future = pool.submit(call, "sonnet", crit_prompt, task, 1000)
        gen_initial = gen_future.result()
        crit_initial = crit_future.result()

    # measure tension on initial assessments to decide if crosstalk is needed
    initial_tension = _measure_tension(gen_initial, crit_initial)

    if initial_tension >= CROSSTALK_TENSION_THRESHOLD:
        # tracks disagree: run cross-talk round (2 more Sonnet calls)
        log.info("Crosstalk triggered (tension=%.2f >= %.2f)", initial_tension, CROSSTALK_TENSION_THRESHOLD)

        gen_cross = GENERATIVE_CROSSTALK.format(own=gen_initial, other=crit_initial)
        crit_cross = CRITICAL_CROSSTALK.format(own=crit_initial, other=gen_initial)

        with ThreadPoolExecutor(max_workers=2) as pool:
            gen_future = pool.submit(call, "sonnet", gen_cross, task, 800)
            crit_future = pool.submit(call, "sonnet", crit_cross, task, 800)
            gen_final = gen_future.result()
            crit_final = crit_future.result()

        final_tension = _measure_tension(gen_final, crit_final)
    else:
        # tracks agree: skip crosstalk, pass initial assessments straight through
        log.info("Crosstalk skipped (tension=%.2f < %.2f)", initial_tension, CROSSTALK_TENSION_THRESHOLD)
        gen_final = gen_initial
        crit_final = crit_initial
        final_tension = initial_tension

    return {
        "generative": gen_final,
        "critical": crit_final,
        "tension": final_tension,
        "crosstalk": initial_tension >= CROSSTALK_TENSION_THRESHOLD,
    }


def _measure_tension(gen_text, crit_text):
    """
    Score disagreement between tracks. High tension = escalation signal.
    Same mechanism as Poly's hemispheric tension measurement.
    """
    import re

    gen_words = set(re.findall(r'[a-z]+', gen_text.lower()))
    crit_words = set(re.findall(r'[a-z]+', crit_text.lower()))

    agreement = {"agree", "correct", "strong", "good", "solid", "addresses",
                 "resolved", "fixed", "works", "sufficient"}
    disagreement = {"but", "however", "still", "remains", "missed", "wrong",
                    "weak", "fragile", "broken", "fails", "insufficient",
                    "glossed", "ignored", "overlooked"}

    gen_agree = len(gen_words & agreement)
    gen_disagree = len(gen_words & disagreement)
    crit_agree = len(crit_words & agreement)
    crit_disagree = len(crit_words & disagreement)

    tension = 0.0

    # critical track still disagreeing after crosstalk
    if crit_disagree > crit_agree:
        tension += 0.5

    # generative track conceding significant issues
    if gen_disagree > gen_agree:
        tension += 0.3

    # low word overlap = divergent perspectives
    if gen_words and crit_words:
        overlap = len(gen_words & crit_words) / max(len(gen_words | crit_words), 1)
        if overlap < 0.15:
            tension += 0.3

    return min(1.0, tension)
