# Rector

Multi-agent task orchestrator. Adapted from Polycameralism; theoretical framing draws on Minsky's Society of Mind (agent hierarchy), Global Workspace Theory (shared blackboard), ACT-R (production rules + utility learning for habits/routing), and LC-NE exploit/explore (stall detection). Neuroscience analogies used only where grounded; engineering patterns (saga, global workspace) used where they fit better.

## Stack
- Python 3.10+, CLI-only
- All Claude calls via Claude Code CLI on Max subscription (no API keys needed)
- FastAPI + WebSocket for optional GUI mode

## Run
- `python rector.py "task description" -d /path/to/project`
- `python rector.py -i -d .` for REPL
- `python rector.py --gui -d .` for GUI (needs `pip install fastapi uvicorn websockets`)
- `python rector.py "task" -d . --debug` for layer-by-layer output

## Architecture
4 modes: code, write, research, analyze
Pipeline: scanner → classifier → memory → stall check → habits → router → sensors (haiku×5) → specialists (sonnet×N) → integration tracks → integrator
Fast path (simple tasks): skips sensors and tracks, 1 haiku + 3 sonnet
Full pipeline (complex): 6 haiku + 6+ sonnet + 0-1 opus

## Key files
- rector.py: main pipeline engine, CLI entry
- client.py: Claude CLI subprocess calls, retry/backoff, circuit breaker
- router.py: complexity scoring, mode config, specialist activation
- specialists.py: 6 specialists (planner, executor, critic, researcher, debugger, synthesizer)
- tracks.py: generative + critical integration tracks, cross-talk
- integrator.py: final assembly, opus escalation logic
- stall.py: exploit/explore tradeoff (LC-NE model), saga-pattern retry/rollback
- habits.py: per-project specialist pattern learning (ACT-R utility model)

## State
- .rector/state.json: per-project persistence
- .rector/habits.json: learned patterns

## Design decisions
- Fast path is default (most tasks skip sensors/tracks)
- Specialists have tool access (unlike Poly which only produced thoughts)
- No API/SDK needed; all through CLI on Max
- Escalation to Opus only when tension > 0.6 or stall + high complexity
