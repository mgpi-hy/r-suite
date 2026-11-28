# Model setup

Register, Rhetor, Riposte's optional AI features, and Rector can use local inference. No API key is needed for a local server unless you configure that server to require authentication. Radish (including Rootle), Resound, Recount, Reflex, and Riposte's core editor/analysis do not require a model server.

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
