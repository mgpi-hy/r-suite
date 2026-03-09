# RECTOR: Adaptive Multi-Agent Task Orchestrator

## Name

Latin *rector*: director, governor, the one who steers. Not the one who does the work; the one who knows which worker to send and when to pull them back.

## Lineage

Fork of the Polycameralism architecture. Poly models a mind *being*; Rector models a mind *doing*. Same bones (cheap perception → selective routing → parallel processing → cross-talk → integration → escalation), different muscles. Poly's emotional layers become task-awareness layers. Poly's midbrains become functional specialists. Poly's hemispheres become generative/critical parallel tracks. Poly's metaself becomes a work-product integrator.

## The Neurological Argument

Four task modes. Four genuinely distinct neural circuits.

- **Coding**: fronto-parietal network. NOT language circuits. Code comprehension recruits the same regions as formal logic and symbolic math (Ivanova et al., 2020). dlPFC handles planning/decomposition, ACC monitors errors, insula provides the gut-feeling bug detection, caudate handles procedural rule application.
- **Writing**: DMN-Executive coupling. Unusual: these networks are normally antagonistic, but during creative cognition they cooperate (Beaty et al., 2015). Left IFG acts as internal editor; suppressing it increases originality. Cerebellum handles linguistic timing and rhythm. Generative drafting = DMN; revision = Executive + Salience network.
- **Research**: hippocampal-PFC binding. Hippocampus binds disparate information into coherent representations. dlPFC maintains 2-3 competing hypotheses simultaneously (Koechlin). Right aSTG gamma burst for insight moments. Source monitoring = PFC gating hippocampal retrieval.
- **Data analysis**: dual systems. Basal ganglia for implicit pattern learning (feedback-driven, statistical), PFC + anterior striatum for explicit rule-based categorization. These compete via Bayesian arbitration (Daw et al., 2005).

Three meta-systems coordinate across modes:

1. **Salience network** (anterior insula + dACC): detects when to switch modes. Maps to Rector's Router.
2. **LC-NE system** (locus coeruleus-norepinephrine): controls exploit/explore tradeoff. Phasic mode = stay deep in current approach. Tonic mode = current approach isn't working, broaden search. Maps to Rector's Stall Detector.
3. **Frontoparietal executive network**: implements the active cognitive strategy. Maps to Rector's active Mode configuration.

The brain doesn't run one general-purpose processor on different tasks. It runs different specialized networks coordinated by meta-systems. Rector does the same thing with models.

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

HAIKU LAYERS (cheap, always-on perception):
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

Poly's hippocampus retrieved memories from narrative history. Rector's scanner retrieves state from the filesystem.

- Scans project structure (file tree, git status, recent changes)
- Identifies relevant files based on task description (keyword matching against filenames and recent git diffs)
- Detects project type (language, framework, test runner, build system)
- Reads any existing progress/state files from prior sessions
- Provides compressed workspace summary to all downstream layers

Implementation: pure Python. `os.walk`, `git log`, `git diff`, file extension detection, cached file tree with modification timestamps.

### Task Classifier

Poly's basal ganglia classified input by topic (emotion, abstract, creative, technical). Rector classifies by work mode.

**Primary classification** (one of four):
- `code` — writing, debugging, or modifying code
- `write` — producing prose, documentation, creative text
- `research` — finding, evaluating, and synthesizing information
- `analyze` — working with data, generating insights from structured information

**Secondary features** (additive):
- `has_files` — task references specific files
- `multi_file` — task spans multiple files
- `greenfield` — creating something new vs modifying existing
- `debugging` — fixing something broken
- `iterative` — task requires multiple rounds of refinement
- `ambiguous` — task needs clarification before execution

Implementation: Haiku call (10 tokens), same as Poly's feature extraction. Falls back to keyword heuristics if the call fails.

### Stall Detector

Poly's RAS regulated arousal; high arousal = more modules activated. Rector's stall detector regulates the exploit/explore tradeoff. This is the LC-NE system.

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

**Actions on tonic mode**:
1. Force-activate specialists that haven't fired (Poly's anti-circling from proprioceptive feedback)
2. Escalate to more capable model
3. Switch strategy (different search terms, different implementation approach, different analytical angle)
4. Surface the stall to the user with a concrete description of what's stuck

Implementation: no API calls. Tracks a rolling window of outcomes (test results, error counts, output diffs). Computes a momentum score. Threshold triggers mode switch.

### Habit Tracker

Poly's basal ganglia tracked which midbrains co-activated for which input types. Rector tracks which specialist configurations work for which task types in this project.

- Records: task type + specialist activation pattern + outcome (success/failure/partial)
- Over time, learns project-specific patterns: "in this codebase, the debugger should always fire with the researcher because errors tend to be in dependencies"
- Biases future routing based on learned patterns

Implementation: JSON persistence, same as Poly's `habits.json`. Statistical co-activation counts.

### Memory

Poly's narrative memory made many processes believe they were one person. Rector's memory makes each session aware of prior sessions' work.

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

Poly's thalamus integrated amygdala + RAS + basal ganglia + hippocampus signals and selected which midbrains to fire. Rector's router does the same for specialists.

Inputs:
- Task classification (mode + features)
- Workspace scan results (project type, relevant files, existing state)
- Stall detector state (exploit/explore, momentum)
- Habit biases (what worked before for similar tasks)
- Memory (prior session context)

Outputs:
- Which sensors to activate (all 5 by default; can skip if task is simple)
- Which specialists to fire and in what order
- Which tools each specialist gets access to
- What model tier for each specialist (Haiku/Sonnet/Opus)
- Whether to use parallel or sequential execution
- Integration track configuration (generative/critical split)

The router doesn't use an API call. It's a scoring function, same as Poly's thalamus, with keyword triggers, habit biases, feature-based gating, and complexity thresholds.

---

## Sensors (Haiku, always-on)

Poly's faculties were perception modules: linguistic, pattern, social, aesthetic, temporal, salience, proprioceptive. Seven always-on Haiku calls producing comma-separated tags.

Rector's sensors perceive the workspace and task, not conversation. Five sensors, each a Haiku call (20 tokens max), firing every turn.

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

## Specialists (Sonnet, selectively activated)

Poly's midbrains were emotional/cognitive modes (reactive, analytical, associative, adversarial, appetitive, predictive, inhibitory, narrative). Eight Haiku calls producing sentence-fragment thoughts.

Rector's specialists are functional agents. Six specialists, each a Sonnet call with mode-specific tools. They produce work artifacts (code, prose, search results, analysis), not thoughts.

### Planner

Decomposes the task into ordered steps. Identifies dependencies, estimates complexity, proposes execution strategy.

- **Code mode**: reads codebase structure, identifies files to modify, proposes implementation steps, predicts test impact
- **Write mode**: generates outline, identifies required research, proposes section order
- **Research mode**: generates search strategy, identifies source types needed, proposes synthesis approach
- **Analysis mode**: profiles data, generates hypotheses, proposes analytical pipeline

Max tokens: 500. Fires first. Its output configures what the other specialists do.

Inference: `temperature: 0.4, top_k: 80` (precise, structured)

### Executor

Produces the primary artifact. This is the workhorse.

- **Code mode**: writes code. Has tools: file read/write, bash execution, glob, grep
- **Write mode**: writes prose. Has tools: file read/write, style guide reference
- **Research mode**: searches and retrieves. Has tools: web search, web fetch, file read
- **Analysis mode**: writes and runs analysis code. Has tools: file read/write, bash (sandboxed), data file access

Max tokens: 4096. This is where most of the work happens.

Inference: mode-dependent. Code: `temperature: 0.3`. Writing: `temperature: 0.7`. Research: `temperature: 0.5`. Analysis: `temperature: 0.4`.

### Critic

Evaluates executor output. Finds problems before they propagate.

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

## Integration Tracks (Sonnet, parallel)

Poly's hemispheres were left (logical) and right (intuitive), each a Sonnet instance that thought it was the whole self. After initial passes, they did cross-talk and synthesis.

Rector's integration tracks are **Generative** and **Critical**. This maps to the brain's DMN-Executive coupling: two normally antagonistic networks that must cooperate for high-quality output.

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

Same mechanism as Poly's hemispheric tension measurement. Word-overlap and sentiment analysis between track outputs. High tension = the tracks fundamentally disagree about whether the output is good enough. This is the escalation signal.

---

## Integrator (Sonnet or Opus)

Poly's metaself spoke to the user as one unified person. Rector's integrator assembles the final work product.

The integrator receives:
- Both track outputs (presented as undifferentiated perspectives, same as Poly)
- Sensor tags
- The original task description

It produces the actual output: the code diff, the written text, the research synthesis, the analytical report. It resolves tensions between tracks, applies final quality checks, and formats the output.

**Escalation to Opus**: triggered by high track tension, high task complexity (from router), or stall detector in tonic mode after multiple cycles. Same scoring mechanism as Poly's `should_escalate_to_opus`.

---

## Mode Configurations

The router selects a mode, which determines the default specialist activation pattern, tool assignments, and quality criteria. This is analogous to Poly's thalamus gating, but instead of routing midbrains to hemispheres, it configures the entire specialist layer.

### Code Mode

```
Primary specialists:  planner → executor → critic
Support specialists:  researcher (parallel), debugger (on error)
Executor tools:       file read/write, bash, glob, grep
Quality gate:         tests pass, no lint errors, code review clean
Generative track:     receives planner + executor + researcher
Critical track:       receives critic + debugger + error sensor
```

### Write Mode

```
Primary specialists:  planner → executor → critic
Support specialists:  researcher (parallel), synthesizer (if multi-section)
Executor tools:       file read/write, style guide, reference docs
Quality gate:         voice check, coherence, factual accuracy, length
Generative track:     receives planner + executor + researcher
Critical track:       receives critic + quality sensor
```

### Research Mode

```
Primary specialists:  planner → researcher → synthesizer → critic
Support specialists:  executor (for writing up findings)
Researcher tools:     web search, web fetch, file read, DOI lookup
Quality gate:         all citations verified, sources credible, synthesis coherent
Generative track:     receives researcher + synthesizer
Critical track:       receives critic (citation verification)
```

### Analysis Mode

```
Primary specialists:  planner → researcher (data profiling) → executor → critic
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
7. SENSORS               [haiku×5]  perceive workspace (parallel)
8. SPECIALISTS           [sonnet×N] do the work (sequential or parallel per plan)
   8a. Planner fires first
   8b. Primary specialists fire (may be parallel)
   8c. Support specialists fire if triggered
   8d. Critic fires last in specialist layer
9. INTEGRATION TRACKS    [sonnet×2] generative + critical (parallel)
   9a. Initial pass
   9b. Cross-talk (one round)
10. INTEGRATOR           [sonnet/opus] assemble final output
11. STATE SAVE           [free]     persist session state, update habits
```

Minimum cost (simple task): 1 Haiku (classify) + 5 Haiku (sensors) + 2 Sonnet (executor + critic) + 2 Sonnet (tracks) + 1 Sonnet (integrator) = 6 Haiku + 5 Sonnet.

This is more expensive than a single Claude call but cheaper than Poly (which runs 7 Haiku faculties + N Haiku midbrains + 6 Sonnet hemisphere passes + 1 Sonnet/Opus metaself). The tradeoff: Rector's specialists do actual work with tool access, not just produce thoughts.

**Cost optimization**: for simple tasks (stall detector calm, task classifier confident, low complexity), the router can skip sensors and integration tracks entirely, running just classifier → planner → executor → integrator. This is the "fast path" and costs 1 Haiku + 3 Sonnet.

---

## Client Architecture

All calls through Claude Code CLI on Max subscription. No API/SDK, no per-token cost, no inference parameter tuning. Simpler than Poly's hybrid approach.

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
  habits.json         # specialist co-activation patterns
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

- **Cheap perception before expensive action.** Sensors are Haiku. Specialists are Sonnet. Escalation to Opus is the last resort. This is Poly's core cost architecture.
- **Selective activation.** Not every specialist fires every turn. The router gates activation based on task features, habits, and stall state. This is Poly's thalamus.
- **Parallel processing with cross-talk.** Integration tracks run in parallel, then exchange perspectives. This is Poly's hemispheric architecture.
- **Habit formation.** The system learns what works for this project. This is Poly's basal ganglia.
- **Stall detection and anti-circling.** Poly's proprioceptive faculty detected when the system was repeating itself. Rector's stall detector does the same for task execution.
- **Dynamic model escalation.** When the cheap model isn't enough, escalate. The escalation threshold is learned, not fixed.

## What Rector Adds Beyond Poly

- **Tool access for specialists.** Poly's midbrains produced thoughts. Rector's specialists produce artifacts by using tools (file I/O, bash, web search, etc.).
- **Mode switching.** Poly is always in conversation mode. Rector switches between four task-optimized configurations.
- **External state persistence.** Poly's memory was narrative history in a JSON file. Rector's state includes project-level knowledge that survives across sessions and grows over time.
- **Work-product output.** Poly outputs conversation turns. Rector outputs code diffs, prose documents, research reports, and analytical results.
- **Verification gates.** Between specialist outputs, mechanical verification (run tests, validate citations, check data types) catches errors before they propagate.
- **Fast path.** Simple tasks skip the full pipeline. Poly runs the full architecture every turn regardless of complexity.
