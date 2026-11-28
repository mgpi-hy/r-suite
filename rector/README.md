# Rector

> *rector (n.): Latin, the one who steers*

Multi-agent task orchestrator. You give it a task and a project directory. It routes the work through a tiered pipeline of specialized model calls, integrates the outputs, and delivers a work product. It is not a chatbot. It does not converse. It steers.

Part of the [R-Suite](../) monorepo.

## How it works

Most LLM tooling is a wrapper around a single model call. Rector is a pipeline. When you hand it a task, it first characterizes the workspace for free (no API calls), classifies what kind of work is needed, pulls in session history, and runs an exploit/explore check to make sure it isn't spinning in circles. Then it fans out to five cheap parallel sensors, activates whatever specialists the task requires, runs those specialists on two antagonistic tracks (generative and critical, with deliberate cross-talk between them), and assembles the result. Opus comes in only when the tracks genuinely disagree or the complexity score clears 0.6.

The three-tier cost structure is the point. Most tasks never touch Sonnet. Complex tasks escalate only when they have to.

## Architecture

### Free layers (no API calls)

| Component | Job |
|---|---|
| **Scanner** | Workspace state: file tree, git status, project type detection |
| **Classifier** | Task mode assignment (code / write / research / analyze) |
| **Memory** | Prior session state, project conventions, learned patterns |
| **Stall Detector** | LC-NE exploit/explore model; fires when the pipeline starts circling |
| **Habits** | Per-project specialist patterns accumulated across sessions |
| **Router** | Integrates all signals, selects and configures specialists |

The LC-NE model in the Stall Detector is not a metaphor for "checks if it's stuck." It is a computational model of the locus coeruleus-norepinephrine system's role in balancing exploitation of known-good strategies against exploration of new ones, ported to task-pipeline dynamics. The neuroscience is load-bearing.

### Haiku layer (cheap, parallel)

Five sensors run simultaneously before specialist activation: Scope, Error, Quality, Dependency, Relevance. The Router reads their outputs before committing to a specialist configuration.

### Sonnet layer (selective activation)

**Specialists (6):** Planner, Executor, Critic, Researcher, Debugger, Synthesizer

**Track structure:** Two antagonistic tracks with deliberate cross-talk:

- **Generative track** (DMN-homologous): produces, expands, proposes
- **Critical track** (Executive-homologous): evaluates, constrains, identifies failure modes

The DMN-Executive antagonism mirrors human creative-analytical work, where the two networks are anticorrelated at rest and require active coupling for integrated output. Tasks that need only one track get only one track.

**Integrator:** Assembles track outputs, runs escalation logic, produces final work product.

### Opus layer (on-demand)

Escalation triggers: track disagreement above threshold, or task complexity score > 0.6. Not called otherwise.

### Theoretical grounding

Minsky's Society of Mind (specialist agents with limited scope, emergent capability from composition), Global Workspace Theory (the Integrator as global workspace), ACT-R (Memory and Habits model declarative and procedural memory separately), Saga pattern (each specialist step is independently compensable). See `SPEC.md` for the full treatment.

## Requirements

- Python 3.10+
- A running local/hosted OpenAI-compatible model server, or Claude Code CLI with a subscription
- FastAPI + uvicorn (optional, for the web GUI)

~4,000 lines of Python.

## Usage

```bash
# Run a task against a project directory
python rector.py "task description" -d /path/to/project

# Interactive REPL mode
python rector.py -i -d .

# Web GUI (FastAPI + WebSocket)
python rector.py --gui -d .

# Debug mode (full pipeline trace)
python rector.py "task" -d . --debug
```

State persists per project in `.rector/state.json` and `.rector/habits.json`. The Habits file grows as Rector learns specialist patterns specific to the project; it is the closest thing to a project-level memory that survives between sessions.

## Model backends

The default remains Claude Code CLI. To use installed Ollama models without an API key or Claude installation:

```bash
export RECTOR_PROVIDER=ollama
export RECTOR_MODEL=your-installed-model
python rector.py "task description" -d /path/to/project
```

For LM Studio use `RECTOR_PROVIDER=lmstudio`. Default base URLs are `http://localhost:11434/v1` (Ollama) and `http://localhost:1234/v1` (LM Studio). For another service set `RECTOR_PROVIDER=openai-compatible`, `RECTOR_BASE_URL`, and `RECTOR_MODEL`; set `RECTOR_API_KEY` only if the server requires it.

Optional `RECTOR_HAIKU_MODEL`, `RECTOR_SONNET_MODEL`, and `RECTOR_OPUS_MODEL` override the model for each pipeline tier. Unspecified tiers use `RECTOR_MODEL`; tier names do not require Anthropic models. No provider fallback occurs.

Local specialists support Read, Write, Edit, Glob, Grep, Bash, and WebFetch through the server's tool-calling protocol. Use a model with tool-calling support for file-editing tasks. Each specialist receives only the tools in its routing plan. File tools use the selected project directory and reject paths outside it or inside `.git`; Bash runs with your user privileges and is **not** a sandbox. Commands have a 30-second limit and model/tool cycles have a 16-round limit. WebSearch is unavailable in compatible-server mode; researchers can fetch known URLs with WebFetch.

See [shared model setup](../shared/README.md) and [verification notes](../shared/VERIFICATION.md).
