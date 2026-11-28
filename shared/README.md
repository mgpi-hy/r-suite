# Shared terminal UI

`TuiShell.tsx`, `themes.ts`, and `project.css` are the canonical interface for the five website tools in this repository and FlowSheet. Run `node shared/sync.mjs ../flowsheet` after editing them. Generated copies are committed so each app builds independently.

The look matches synestheizure.net's DOS interface: VT323 on a 15px cell and 21px row, double-line frames, a `C:\PROJECTS\<APP>>` prompt and a function-key row. The site supplies `/fonts/VT323-*.woff2` and `/fonts/DepartureMono-Regular.woff2`; standalone previews fall back to the system monospace font. `TuiTabs` draws view tabs as `[ACTIVE]` with arrow-key movement. `TuiShell` takes `keys` for the function-key row (entries with `run` are buttons; hints without `run` are hidden on touch screens), plus `onCommand` and `commandHelp` for app commands at the prompt. The shell shares the website's eight themes under the website's names (light, dark, bromber, gruvbox, mgpi, pgmi, ipmg, gmpi) and its saved preference, in both directions. It defaults to light. Old names still resolve: `default` and `belladonna-light` to light, `belladonna` to dark, `dracula` to mgpi, `bloodmoon` to pgmi, `seraph` to ipmg. Each theme shows a small mark in the status line taken from its ornament on the website.

The command prompt folds its transcript when focus leaves the footer; history and unfinished input remain intact. Normal Tab navigation remains available to form controls and editors. F6/Shift+F6 selects panes, and the theme, project, and help menus use native dialogs.

`theme bromber` selects Brómber: dark timber, parchment text, woad blue, bramble green, brass and ember accents; `brombr` and `brómber` are command aliases.

The website repository's `npm run build:projects` rebuilds and installs all six apps. Its `tests/projects.browser.cjs` checks synthetic imports, edits, analysis, persistence, timers, exports, themes, and responsive layouts in isolated browser contexts.

# Model setup

Register, Rhetor, Riposte's optional AI features, and Rector can use local inference. No API key is needed for a local server unless you configure that server to require authentication. Radish (including its puzzle game), Resound, Recount, Reflex, and Riposte's core editor/analysis do not require a model server.

## Browser apps

Open Settings in Register or Riposte, or Model settings in Rhetor. Select a provider, enter its API base URL and model name, and save. **List models** queries the selected server; it does not download models. Changing provider or URL clears the key field. Settings, including an optional key, are saved in this browser's local storage; blocked storage falls back to the current session.

| Provider | Default API base URL | Key |
|---|---|---|
| Ollama | `http://localhost:11434/v1` | Optional |
| LM Studio | `http://localhost:1234/v1` | Optional |
| Other OpenAI-compatible | Enter the service's base URL, including `/v1` if required | Server-dependent |
| Anthropic | `https://api.anthropic.com/v1` | Required |
| Claude Code CLI | Register backend only | CLI subscription/login |

Start your local model server and load/install a model before using it. Enter that exact model identifier, not a pipeline tier name. Local models vary in structured-output and tool-calling quality. A model that chats successfully may still struggle with a full analysis schema.

Rhetor and Riposte call the selected endpoint from the browser. The model server must allow the frontend's origin. For Ollama, set `OLLAMA_ORIGINS` to your development origin before starting its server, if the default localhost allowance does not cover it. For LM Studio, enable CORS in the server settings if needed. Run local frontends over HTTP on localhost; a hosted HTTPS frontend may block HTTP local endpoints as mixed content. Register sends generation requests through its Python backend; **List models** still uses the browser.

Provider protocols: [Ollama compatibility](https://docs.ollama.com/api/openai-compatibility), [LM Studio tool use](https://lmstudio.ai/docs/developer/openai-compat/tools). Hosted compatible services must implement Chat Completions; provider-specific extensions are not assumed. No automatic fallback sends input to another provider.

## Rector

See [Rector's environment settings](../rector/README.md#model-backends). `model_http.py` uses Python's standard library and can run without the Anthropic SDK or Claude CLI. Local file-editing workflows require a tool-capable model.

## Verification commands

From the repository root (Node 22.6+ for TypeScript test imports):

```bash
node --experimental-strip-types --test shared/tests/*.test.mjs
python -m unittest discover -s shared/tests -p 'test_*.py' -v
```

These tests bind temporary loopback servers; they do not call external providers. Backend tests additionally need pytest, FastAPI, HTTPX, and the optional Anthropic SDK:

```bash
python -m pytest register/server/tests -q
cd rector
python -m pytest -q
```

Each frontend has `npm test` and `npm run build`. Keep `shared/` next to the tool directories when cloning or deploying.
