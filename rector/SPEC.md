# RECTOR: Adaptive Multi-Agent Task Orchestrator

## Name

Latin *rector*: director, governor, the one who steers. Not the one who does the work; the one who knows which worker to send and when to pull them back.

## Lineage

Fork of the Polycameralism architecture. Poly models a mind *being*; Rector models a mind *doing*. Same bones (cheap perception, selective routing, parallel processing, cross-talk, integration, escalation), different muscles. Poly's emotional layers become task-awareness layers. Poly's midbrains become functional specialists. Poly's hemispheres become generative/critical parallel tracks. Poly's metaself becomes a work-product integrator.

## Theoretical Framing

Let's be honest about what Rector is and isn't. It's a multi-agent orchestrator that borrows from cognitive science where the borrowing is load-bearing, and uses engineering patterns where those fit better. The early versions of this document leaned too hard on neuroscience analogies. Some held up. Most didn't. Here's where we actually stand.

### What's Real (Grounded Mappings)

**LC-NE exploit/explore for stall detection.** The locus coeruleus-norepinephrine system (Aston-Jones & Cohen 2005) has two modes: phasic (high signal-to-noise, stay focused on what's working) and tonic (low signal-to-noise, broaden the search space because what you're doing isn't working). This maps cleanly to Rector's stall detector. When metrics are trending positive, stay deep. When the same test has failed five times, stop repeating yourself and try something else. The phasic/tonic distinction isn't a metaphor here; it's the actual computational logic we implemented.

**DMN-Executive antagonism for integration tracks.** The default mode network and the executive control network are normally antagonistic, they suppress each other. But during creative cognition, they cooperate through controlled cross-talk (Beaty et al. 2018). Rector's generative and critical tracks are built on this: two processes with opposing orientations (build it up vs. tear it down) that exchange perspectives and produce better output than either would alone. The alternating activation pattern is real, and it's the reason integration tracks exist instead of a single evaluator.

**Four modes as distinct cognitive configurations.** Coding recruits fronto-parietal networks, not language circuits (Ivanova et al. 2020). Writing requires DMN-Executive coupling that's unusual in other tasks (Beaty et al. 2015). Research depends on hippocampal-PFC binding for integrating disparate sources (Koechlin). Data analysis uses dual systems, implicit pattern detection competing with explicit rule application (Daw et al. 2005). These are genuinely different neural configurations, not arbitrary categories. The four-mode decomposition isn't just organizational convenience; it reflects real differences in what cognitive work each task type demands.

### What's Metaphor (Honest About the Gap)

**Scanner is not a hippocampus.** The old spec called it that. Wrong. The hippocampus does relational binding across episodes, it's how you connect "I saw this bug before" with "it was in that dependency." The scanner does a one-shot filesystem read. It catalogs what's there right now. That's workspace perception, not memory consolidation. The *memory module* is closer to hippocampal function (binding prior session context to current task). Call the scanner what it is: a workspace perception module.

**Sensors are not biological perception.** Biological sensory systems process raw, unstructured streams bottom-up. Rector's sensors receive pre-structured text and classify it top-down. They're cheap classifiers, a panel of Haiku calls that tag workspace state with useful labels. The "sensor" name is fine as shorthand, but don't confuse it with anything perceptual. These are tag-based pre-screening modules.

**Habit tracker is a simplified basal ganglia, emphasis on simplified.** The basal ganglia analogy is partially valid: both systems learn stimulus-response associations from outcome feedback, and Rector now does temporal credit assignment on specialist activations. But actual procedural learning in the basal ganglia involves dopaminergic reward prediction errors, temporal difference learning across variable delays, and competition between multiple cortico-striatal loops. Rector's habit tracker is a JSON file that counts co-activations and success rates. It's doing utility learning, yes. It's doing it the way ACT-R does it (see below), not the way the striatum does it.

### Better Theoretical Frames

Three frameworks describe Rector more honestly than the original neural-circuit framing:

**Minsky's Society of Mind.** Rector is a hierarchy of agents with selective activation. Minsky's "agencies" are collections of simpler agents that accomplish things none could do alone, coordinated by other agents that select and suppress them. That's Rector. The router is a Minskyan "manager" selecting which agencies to deploy. The stall detector is a "censor," a process that detects failure and forces a strategy change. K-lines (knowledge-lines that reactivate previously successful agent combinations) are basically what the habit tracker stores. If you want a single theoretical home for the architecture, this is it.

**Global Workspace Theory (Baars/Dehaene).** The orchestrator's blackboard, the shared state that all layers read from and write to, is a global workspace. Sensor tags, specialist outputs, and track assessments all compete for influence over the final integration. GWT's key insight is that consciousness (or in our case, the final output) emerges from a competition for broadcast access to a shared workspace. This framing suggests real improvements we haven't built yet: broadcast/ignition dynamics, where a specialist's output doesn't just get passed along but gets amplified and broadcast to all other active processes when it crosses a relevance threshold.

**ACT-R (Anderson).** The router/habits interaction is best described as production rules with utility learning. ACT-R's production system fires rules based on pattern matching against current state, and rule utilities are updated based on outcomes. That's exactly what the habit tracker does: "when task type is X and project type is Y, activate specialists A, B, C" is a production rule, and the success/failure tracking is utility learning. More honest about the mechanism than calling it basal ganglia.

**Saga pattern (distributed systems).** The stall detector's retry/rollback behavior, try an approach, detect failure, compensate, try a different approach, is a saga. Not a neuroscience concept at all; it's a distributed systems pattern for managing long-running transactions without distributed locks. The stall detector manages a saga across specialist invocations, with compensating actions (force-activate unused specialists, escalate model tier, switch strategy) when a step fails repeatedly.

---

## Architecture

```
FREE LAYERS (no API calls):
  Workspace Scanner  - file state, project structure, git status
  Task Classifier    - coding / writing / research / analysis
  Stall Detector     - progress tracking, error accumulation, exploit/explore
  Habit Tracker      - which specialists work for which task types
  Memory             - prior work, project conventions, learned patterns
  Router             - integrates all signals, selects mode + specialists

HAIKU LAYERS (cheap classifiers, always-on):
  5 Sensors          - scope, errors, quality, dependencies, relevance

SONNET LAYERS (selective activation):
  6 Specialists      - planner, executor, critic, researcher, debugger, synthesizer

INTEGRATION (Sonnet or Opus):
  2 Tracks           - generative + critical (parallel, cross-talk)
  1 Integrator       - assembles final work product

OPUS (on-demand escalation):
  Integrator upgrades when tracks disagree or task complexity warrants it
```

---

## Free Layers

No API calls. Pure computation. These run before any model is invoked.

### Workspace Scanner

A workspace perception module. Reads the current state of the project and produces a compressed summary for downstream layers.

- Scans project structure (file tree, git status, recent changes)
- Identifies relevant files based on task description (keyword matching against filenames and recent git diffs)
- Detects project type (language, framework, test runner, build system)
- Reads any existing progress/state files from prior sessions
- Provides compressed workspace summary to all downstream layers

Implementation: pure Python. `os.walk`, `git log`, `git diff`, file extension detection, cached file tree with modification timestamps.

### Task Classifier

Determines which cognitive configuration the task requires.

**Primary classification** (one of four):
- `code`: writing, debugging, or modifying code
- `write`: producing prose, documentation, creative text
- `research`: finding, evaluating, and synthesizing information
- `analyze`: working with data, generating insights from structured information

**Secondary features** (additive):
- `has_files`: task references specific files
- `multi_file`: task spans multiple files
- `greenfield`: creating something new vs modifying existing
- `debugging`: fixing something broken
- `iterative`: task requires multiple rounds of refinement
- `ambiguous`: task needs clarification before execution

Implementation: Haiku call (10 tokens). Falls back to keyword heuristics if the call fails.

### Stall Detector

The exploit/explore switch. This is where the LC-NE mapping is real, not metaphorical.

**Phasic mode (exploit)**: current approach is working. Metrics trending positive. Stay deep.
- Tests passing rate increasing
- Word count growing, voice check passing
- Sources found and verified
- Analysis producing coherent results

**Tonic mode (explore)**: current approach is stalling. Metrics flat or declining. Broaden.
- Same test still failing after N attempts
- Writer circling (same ideas restated)
- No relevant sources found
- Analysis code throwing errors repeatedly

**Compensating actions on tonic mode** (the saga pattern):
1. Force-activate specialists that haven't fired
2. Escalate to more capable model
3. Switch strategy (different search terms, different implementation approach, different analytical angle)
4. Surface the stall to the user with a concrete description of what's stuck

Implementation: no API calls. Tracks a rolling window of outcomes (test results, error counts, output diffs). Computes a momentum score. Threshold triggers mode switch.

### Habit Tracker

Production rules with utility learning (the ACT-R framing). Tracks which specialist configurations produce good outcomes for which task types in this project.

- Records: task type + specialist activation pattern + outcome (success/failure/partial)
- Over time, learns project-specific patterns: "in this codebase, the debugger should always fire with the researcher because errors tend to be in dependencies"
- Biases future routing based on learned utilities
- This is Minsky's K-lines: reactivating previously successful agent combinations

Implementation: JSON persistence. Statistical co-activation counts with temporal credit assignment.

### Memory

The closest thing to hippocampal function in the system. Binds context from prior sessions to the current task, enabling recognition of recurring patterns and retrieval of project-specific knowledge.

**Session State** (per-project, persisted):
- Task history: what was attempted, what succeeded, what failed
- Project conventions discovered: test commands, build commands, code style, file organization patterns
- Known gotchas: things that broke and how they were fixed
- Progress on multi-session tasks: structured checkpoint data

**Working Memory** (per-session, volatile):
- Current task decomposition
- Active specialist outputs
- Accumulated context from tool use
- Error log

Implementation: JSON files in a `.rector/` directory within the project. Session state survives across invocations. Working memory is in-process only.

### Router

The Minskyan manager. Integrates all free-layer signals and decides which agencies to deploy.

Inputs:
- Task classification (mode + features)
- Workspace scan results (project type, relevant files, existing state)
- Stall detector state (exploit/explore, momentum)
- Habit utilities (what worked before for similar tasks)
- Memory (prior session context)

Outputs:
- Which sensors to activate (all 5 by default; can skip if task is simple)
- Which specialists to fire and in what order
- Which tools each specialist gets access to
- What model tier for each specialist (Haiku/Sonnet/Opus)
- Whether to use parallel or sequential execution
- Integration track configuration (generative/critical split)

The router doesn't use an API call. It's a scoring function: keyword triggers, habit biases, feature-based gating, and complexity thresholds. GWT framing: it controls broadcast access to the global workspace.

---

## Sensors (Haiku, Always-On)

Five cheap classifiers, each a Haiku call (20 tokens max), firing every turn. They tag workspace state for downstream consumption. Not perception in the biological sense; top-down categorization of already-structured information.

### Scope Sensor
Detects task scope relative to what's been asked. Feature creep, under-specification, implicit requirements. Tags like: `contained`, `growing`, `under-specified`, `multi-step`, `needs-clarification`.

### Error Sensor
Parses error output, test failures, lint warnings, type errors. Tags like: `syntax-error`, `type-mismatch`, `test-failure:3/10`, `import-missing`, `clean`.

### Quality Sensor
Mode-specific quality assessment:
- Code: `tests-passing`, `untested`, `style-violation`, `complexity-high`
- Writing: `voice-consistent`, `voice-drift`, `coherent`, `repetitive`, `under-length`
- Research: `sources-verified`, `citation-unverified`, `claim-unsupported`
- Analysis: `statistically-valid`, `sample-too-small`, `correlation-not-causation`

### Dependency Sensor
What depends on what. Execution order constraints. Tags like: `blocked-by:tests`, `prerequisite:schema`, `independent`, `parallelizable`.

### Relevance Sensor
Is the current specialist output actually addressing the task? Drift detection. Tags like: `on-task`, `tangent`, `over-engineering`, `under-scoped`.

---

## Specialists (Sonnet, Selectively Activated)

Six functional agents, each a Sonnet call with mode-specific tools. They produce work artifacts (code, prose, search results, analysis). In Minsky's terms, these are the agencies that do the actual work, selectively activated by the manager (router) based on task requirements and learned utilities.

### Planner

Decomposes the task into ordered steps. Identifies dependencies, estimates complexity, proposes execution strategy.

- **Code mode**: reads codebase structure, identifies files to modify, proposes implementation steps, predicts test impact
- **Write mode**: generates outline, identifies required research, proposes section order
- **Research mode**: generates search strategy, identifies source types needed, proposes synthesis approach
- **Analysis mode**: profiles data, generates hypotheses, proposes analytical pipeline

Max tokens: 500. Fires first. Its output configures what the other specialists do.

Inference: `temperature: 0.4, top_k: 80` (precise, structured)

### Executor

Produces the primary artifact. The workhorse.

- **Code mode**: writes code. Has tools: file read/write, bash execution, glob, grep
- **Write mode**: writes prose. Has tools: file read/write, style guide reference
- **Research mode**: searches and retrieves. Has tools: web search, web fetch, file read
- **Analysis mode**: writes and runs analysis code. Has tools: file read/write, bash (sandboxed), data file access

Max tokens: 4096. This is where most of the work happens.

Inference: mode-dependent. Code: `temperature: 0.3`. Writing: `temperature: 0.7`. Research: `temperature: 0.5`. Analysis: `temperature: 0.4`.

### Critic

Evaluates executor output. The Minskyan censor: finds problems before they propagate.

- **Code mode**: reviews for bugs, security issues, style violations, missing edge cases. Runs tests.
- **Write mode**: checks voice consistency against style guide, coherence, factual claims, length
- **Research mode**: verifies citations (DOI lookup, URL validation), checks for hallucinated references, evaluates source credibility
- **Analysis mode**: checks statistical validity, looks for confounds, validates methodology

Max tokens: 500. Fires after executor. Its output can trigger executor re-run.

Inference: `temperature: 0.3, top_k: 60` (precise, skeptical)

### Researcher

Finds information the executor needs. Context retrieval is the differentiator in agent quality (Augment Code's SWE-bench Pro results confirm this).

- **Code mode**: searches codebase for relevant patterns, reads documentation, finds similar implementations
- **Write mode**: finds references, verifies claims, locates source material
- **Research mode**: primary role. Web search, academic database queries, source evaluation
- **Analysis mode**: finds relevant datasets, documentation for analytical methods, domain-specific context

Max tokens: 1000. Can fire in parallel with executor if the planner identifies independent research tasks.

Inference: `temperature: 0.5`

### Debugger

Diagnoses failures. Not just code bugs; any failure in any mode.

- **Code mode**: reads error output, traces execution, identifies root cause, proposes fix
- **Write mode**: identifies why a section isn't working (structural problem? voice? factual error?), proposes revision strategy
- **Research mode**: diagnoses search failures (wrong terms? wrong databases? question too broad?)
- **Analysis mode**: diagnoses data pipeline failures, statistical anomalies, data quality issues

Max tokens: 500. Fires when error sensor detects problems or when stall detector enters tonic mode.

Inference: `temperature: 0.4`

### Synthesizer

Combines outputs from multiple specialists or multiple execution rounds into a coherent whole.

- **Code mode**: integrates multi-file changes, ensures consistency across modifications
- **Write mode**: ensures sections cohere, maintains narrative/argumentative thread
- **Research mode**: integrates findings from multiple sources into unified analysis
- **Analysis mode**: combines multiple analytical passes into coherent report

Max tokens: 1000. Fires last in the specialist layer.

Inference: `temperature: 0.5`

---

## Integration Tracks (Sonnet, Parallel)

The DMN-Executive mapping is real here. Two normally antagonistic orientations forced into cooperation through structured cross-talk. This is the mechanism that makes the output better than a single pass.

### Generative Track

Receives: planner output, executor output, synthesizer output, researcher findings.

Orientation: constructive. What can be built from these pieces? What's the best version of the output? What's missing that would make it better?

System prompt emphasizes: forward motion, creative solutions, maximizing the quality of the work product.

### Critical Track

Receives: critic output, debugger output, error sensor tags, quality sensor tags.

Orientation: evaluative. What's wrong? What's fragile? What will break under edge cases? Where does the output fail to meet the spec?

System prompt emphasizes: skepticism, rigor, finding the load-bearing weakness.

### Cross-Talk

After initial passes, each track reacts to the other's assessment. The generative track considers the critical track's objections. The critical track considers whether the generative track's solutions address its concerns. One round of cross-talk (same as Poly's crosstalk, which proved sufficient).

### Tension Detection

Word-overlap and sentiment analysis between track outputs. High tension = the tracks fundamentally disagree about whether the output is good enough. This is the escalation signal. In GWT terms: the workspace hasn't converged; broadcast is incoherent; the system needs a more capable integrator to resolve the conflict.

---

## Integrator (Sonnet or Opus)

Assembles the final work product. Receives both track outputs (presented as undifferentiated perspectives), sensor tags, and the original task description.

It produces the actual output: the code diff, the written text, the research synthesis, the analytical report. It resolves tensions between tracks, applies final quality checks, and formats the output.

**Escalation to Opus**: triggered by high track tension, high task complexity (from router), or stall detector in tonic mode after multiple cycles.

---

## Mode Configurations

The router selects a mode, which determines the default specialist activation pattern, tool assignments, and quality criteria. In ACT-R terms, each mode is a goal buffer state that changes which production rules are eligible to fire.

### Code Mode

```
Primary specialists:  planner -> executor -> critic
Support specialists:  researcher (parallel), debugger (on error)
Executor tools:       file read/write, bash, glob, grep
Quality gate:         tests pass, no lint errors, code review clean
Generative track:     receives planner + executor + researcher
Critical track:       receives critic + debugger + error sensor
```

### Write Mode

```
Primary specialists:  planner -> executor -> critic
Support specialists:  researcher (parallel), synthesizer (if multi-section)
Executor tools:       file read/write, style guide, reference docs
Quality gate:         voice check, coherence, factual accuracy, length
Generative track:     receives planner + executor + researcher
Critical track:       receives critic + quality sensor
```

### Research Mode

```
Primary specialists:  planner -> researcher -> synthesizer -> critic
Support specialists:  executor (for writing up findings)
Researcher tools:     web search, web fetch, file read, DOI lookup
Quality gate:         all citations verified, sources credible, synthesis coherent
Generative track:     receives researcher + synthesizer
Critical track:       receives critic (citation verification)
```

### Analysis Mode

```
Primary specialists:  planner -> researcher (data profiling) -> executor -> critic
Support specialists:  debugger (on error), synthesizer (for report)
Executor tools:       file read/write, bash (sandboxed), data files
Quality gate:         code runs clean, results reproducible, methodology sound
Generative track:     receives planner + executor + researcher
Critical track:       receives critic + error sensor + quality sensor
```

---

## The Pipeline

One turn through Rector:

```
1. WORKSPACE SCAN        [free]     read project state
2. TASK CLASSIFY         [haiku]    determine mode + features
3. MEMORY LOAD           [free]     retrieve prior session state
4. STALL CHECK           [free]     exploit or explore?
5. HABIT BIAS            [free]     what worked before?
6. ROUTE                 [free]     select mode config, specialist activation
7. SENSORS               [haiku*5]  tag workspace state (parallel)
8. SPECIALISTS           [sonnet*N] do the work (sequential or parallel per plan)
   8a. Planner fires first
   8b. Primary specialists fire (may be parallel)
   8c. Support specialists fire if triggered
   8d. Critic fires last in specialist layer
9. INTEGRATION TRACKS    [sonnet*2] generative + critical (parallel)
   9a. Initial pass
   9b. Cross-talk (one round)
10. INTEGRATOR           [sonnet/opus] assemble final output
11. STATE SAVE           [free]     persist session state, update habit utilities
```

Minimum cost (simple task): 1 Haiku (classify) + 5 Haiku (sensors) + 2 Sonnet (executor + critic) + 2 Sonnet (tracks) + 1 Sonnet (integrator) = 6 Haiku + 5 Sonnet.

More expensive than a single Claude call, cheaper than Poly (which runs 7 Haiku faculties + N Haiku midbrains + 6 Sonnet hemisphere passes + 1 Sonnet/Opus metaself). The tradeoff: Rector's specialists do actual work with tool access, not just produce thoughts.

**Cost optimization**: for simple tasks (stall detector calm, task classifier confident, low complexity), the router can skip sensors and integration tracks entirely, running just classifier, planner, executor, integrator. This is the "fast path" and costs 1 Haiku + 3 Sonnet.

---

## Client Architecture

All calls through Claude Code CLI on Max subscription. No API/SDK, no per-token cost, no inference parameter tuning.

```python
# model routing, all via CLI
HAIKU  = "haiku"      # sensors, classifier
SONNET = "sonnet"     # specialists, tracks, integrator
OPUS   = "opus"       # escalated integrator
```

Tool access for specialists goes through subprocess calls to Claude Code CLI with `--tools` flags scoping available tools per specialist.

---

## State Persistence

### Per-Project State (`.rector/`)

```
.rector/
  state.json          # task history, project conventions, known gotchas
  habits.json         # specialist co-activation patterns + utilities
  checkpoints/        # work-in-progress snapshots
  logs/               # turn-by-turn execution logs
```

### Per-Session State (in-memory)

```python
{
  "task": str,                    # current task description
  "mode": str,                   # code/write/research/analyze
  "plan": list,                  # decomposed steps from planner
  "specialist_outputs": dict,    # name -> output
  "sensor_tags": list,           # aggregated sensor output
  "track_outputs": dict,         # generative/critical
  "stall_state": dict,           # momentum, exploit/explore, retry count
  "turn_count": int,
}
```

---

## What Rector Does NOT Do

- **Hide its own architecture.** Poly's persona deliberately conceals the multi-process structure. Rector is transparent about what it is: a multi-agent orchestrator with specialized layers. No confabulation, no mystery.
- **Maintain conversation.** Rector is invoked with a task and produces an output. It's not a chat loop. If the task requires multiple rounds, the stall detector and state persistence handle continuity.
- **Replace Claude Code.** Rector orchestrates Claude model instances to do work. It uses Claude Code's tools and CLI as infrastructure. It's a layer on top, not a replacement.

---

## What Rector Inherits From Poly

- **Cheap perception before expensive action.** Sensors are Haiku. Specialists are Sonnet. Escalation to Opus is the last resort.
- **Selective activation.** Not every specialist fires every turn. The router gates activation based on task features, habit utilities, and stall state.
- **Parallel processing with cross-talk.** Integration tracks run in parallel, then exchange perspectives.
- **Habit formation.** The system learns what works for this project.
- **Stall detection and anti-circling.** Detects when the system is repeating itself and forces strategy changes.
- **Dynamic model escalation.** When the cheap model isn't enough, escalate. The escalation threshold is learned, not fixed.

## What Rector Adds Beyond Poly

- **Tool access for specialists.** Poly's midbrains produced thoughts. Rector's specialists produce artifacts by using tools (file I/O, bash, web search, etc.).
- **Mode switching.** Poly is always in conversation mode. Rector switches between four task-optimized configurations.
- **External state persistence.** Poly's memory was narrative history in a JSON file. Rector's state includes project-level knowledge that survives across sessions and grows over time.
- **Work-product output.** Poly outputs conversation turns. Rector outputs code diffs, prose documents, research reports, and analytical results.
- **Verification gates.** Between specialist outputs, mechanical verification (run tests, validate citations, check data types) catches errors before they propagate.
- **Fast path.** Simple tasks skip the full pipeline. Poly runs the full architecture every turn regardless of complexity.

---

## Open Questions: Mode Granularity

The four-mode decomposition (code, write, research, analyze) is grounded in distinct neural configurations. But "grounded in neuroscience" and "optimal for an orchestrator" are different claims. Some open questions for future work.

### 1. Are four modes the right number?

Maybe not. Two candidates for additional modes keep coming up:

**Refactor mode** (distinct from code): Refactoring is not the same cognitive task as writing new code. New code is generative, forward-looking, tolerance for ambiguity. Refactoring is structural, conservative, requires holding the full existing system in working memory while making targeted changes. The risk profile is inverted: new code fails by not working, refactoring fails by breaking what already worked. A refactor mode could prioritize the critic and researcher (understand what exists) over the executor, and use a tighter quality gate (all existing tests must still pass, no behavioral changes).

**Debug mode** (distinct from code): Currently, debugging is a secondary feature that activates the debugger specialist within code mode. But serious debugging sessions have a different rhythm than coding: they're hypothesis-driven, require systematic isolation of variables, and benefit from research-mode-style information gathering (reading docs, searching for similar issues). A standalone debug mode could configure specialists differently, researcher and debugger as primary, executor as support (for writing test cases to isolate the bug), critic for verifying the fix doesn't introduce regressions.

Counter-argument: more modes means more routing complexity, more edge cases in classification, and more surface area for the classifier to get wrong. Four modes might be the sweet spot where classification is easy and configuration differences are large enough to matter.

### 2. Do mode-specific configurations actually earn their keep?

Honest answer: we don't know yet. The mode configurations determine specialist activation order, tool access, quality gates, and inference parameters (temperature, top_k). But it's possible that a single general configuration, fire all relevant specialists, give them all tools, use a moderate temperature, would perform just as well.

The question is whether the constraints help. Lower temperature for code execution, higher for writing; critic-first for debugging, researcher-first for research. These feel right, but "feels right" isn't evidence. A general configuration has the advantage of simplicity: fewer things to get wrong, less routing logic, less maintenance.

The honest test: run the same tasks with mode-specific configs and with a general config. If mode-specific doesn't win by a meaningful margin, drop the complexity.

### 3. What evidence would tell us modes are working?

The habit tracker already records task type, specialist activation pattern, and outcome. The data we need:

- **Per-mode success rates**: do tasks classified as "code" succeed more often when run in code mode config vs. a general config? Same for write, research, analyze.
- **Specialist activation patterns that emerge naturally**: if the habit tracker, given a general config, converges toward mode-specific patterns anyway, that's evidence the modes reflect real structure. If it converges toward a single pattern regardless of task type, the modes are noise.
- **Misclassification cost**: how often does the classifier get the mode wrong, and how much does it hurt? If misclassified tasks fail at similar rates to correctly classified ones, the modes aren't doing anything. If misclassification is catastrophic, the modes are load-bearing.
- **Temperature sensitivity**: does varying inference temperature by mode actually change output quality, or is it within the noise floor?

### 4. More granular or less granular?

**More (8-10 subtypes)**: code-new, code-refactor, code-debug, code-review, write-creative, write-technical, write-edit, research-academic, research-web, analyze-exploratory, analyze-confirmatory. Each could have a distinct specialist configuration. The risk is combinatorial explosion in routing logic and classifier confusion. You'd need a much better classifier (probably Sonnet-level, not Haiku) to distinguish code-refactor from code-debug reliably.

**Less (2-3 macro-types)**: generative (code + write), evaluative (research + analyze), or even just "making things" vs. "understanding things." Simpler routing, fewer configuration parameters, but you lose the mode-specific optimizations that might matter.

**Current best guess**: four is probably close to right. The two strongest candidates for expansion are refactor and debug, because they have genuinely different risk profiles and specialist activation needs. But don't expand until the habit tracker has enough data to show that the existing four modes are earning their keep. Adding modes to a system that can't prove its current modes help is premature optimization.

The general principle: start with the fewest distinctions that capture real structural differences. Split when the data says the current categories are hiding meaningful variation. Merge when they aren't pulling their weight.
