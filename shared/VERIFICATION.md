# Reliability and local-provider verification

This records the bounded reliability pass, not a claim that every possible defect or unfinished feature is resolved. Date: 2026-11-27 (local time).

## Baseline and final checks

- Baseline Rector suite: 209 passed. Final `python -m pytest -q` from `rector/`: 212 passed.
- `npm test` in Radish, Register, Riposte, Resound, Rhetor, Recount, Reflex, and Rector UI: 19 tests passed total. `npm run build` passed in all eight frontends. The three shared-client consumers were rebuilt after the final client changes.
- `node --experimental-strip-types --test shared/tests/*.test.mjs`: 5 passed, using real loopback HTTP servers and synthetic model replies.
- `python -m unittest discover -s shared/tests -p 'test_*.py' -v`: 2 passed against temporary loopback HTTP servers.
- `python -m pytest register/server/tests -q`: 3 passed, exercising FastAPI through its test client and real loopback requests from the standard-library client and Anthropic SDK.
- `python3 -m compileall -q rector register/server shared` and `git diff --check`: passed.

Environment: Node 22.23.1. Rector tests ran in an existing Python environment with pytest; Register provider tests ran in an isolated temporary Python 3.14 environment with FastAPI, HTTPX, Anthropic, and pytest. No paid provider requests were made. HTTP tests require permission to bind loopback sockets in restricted environments.

## Risk ledger and evidence

| Risk / public guarantee | Trigger and plausible fault | Independent oracle / evidence | Cost or remaining limit |
|---|---|---|---|
| Register reports saves only after durable commit and retains newest 100 | Abort after request success; 103 concurrent saves | IndexedDB-compatible transactional fake: rejection and exact retained IDs; abort test failed before fix | Real browser quota failure not forced |
| Riposte undo preserves consecutive nested edits | Same node IDs, different body/label; switch cases | Exact original/intermediate snapshots, isolation test; browser two-step undo | Node editing covered; unrelated case metadata is not in this history |
| Radish/Rhetor stale requests cannot overwrite newer work | Deferred completion in reverse order | Latest-result and loading-state assertions | Helper contract tested; no network timing dependence |
| Resound rejects a misserved dictionary and exposes completed options | HTML returned with HTTP 200 | HTML rejection failed before fix; pronunciation variants preserved; browser haiku 5/7/5, IPA/Unicode, text download checked | Poetry accuracy beyond these fixtures is not established |
| Recount accepts supported export variants without losing dropped files | Renamed Amazon CSV, wrapped Tumblr JSON, unavailable entry API | Hand-authored expected titles/dates/text; three regressions failed before fixes | Tumblr HTML-only archives remain explicitly unsupported |
| Reflex restores valid backups without accepting malformed data | Empty backup, wrong fields, duplicate IDs, UTC/local date boundary | Exact event round trip, malformed-input rejection, local date assertion; prior empty-log regressions retained | No real health records exported or restored during UI verification |
| Rector UI does not claim a disconnected task was submitted | Closed send, obsolete callback, pending microtask after disconnect | Boolean failure, connection events, absence of stale events | Browser boot checked; full live pipeline WebSocket run not exercised |
| Provider choice determines endpoint/model/credentials | Local no-key request, hosted auth, Anthropic format, changed model cache | Real HTTP path/header/body assertions and exact response text; malformed/truncated output fails | LM Studio and paid services verified by protocol fixtures, not live accounts |
| Rector local mode executes only enabled tools in the chosen project | Model requests Write; disabled Write; traversal; ambiguous Edit | Actual temporary file contents, rejected writes, unchanged original file | Bash uses user privileges; it is not sandboxed |

## Negative controls

Before-fix evidence was recorded for Register transaction abort, Resound HTML dictionary loading, three Recount import/drop cases, and Rhetor demo annotation offsets. Each passed after its fix.

One additional predeclared mutation removed the local tool allowlist check in a disposable copy. `test_file_tools_reject_disabled_and_escaping_writes` failed with `DID NOT RAISE ValueError` at the disabled-write assertion. The mutant was killed, the temporary copy removed, and the clean local-backend tests passed afterward. No other mutants were attempted; no broad mutation score or sensitivity claim is made for the remaining tests.

## Live checks

- Existing Ollama installation listed `smollm2:135m` and `qwen3:8b`; no model downloads.
- The shared TypeScript client completed a real short `smollm2:135m` request without a key.
- Rhetor's browser UI listed local models, saved `qwen3:8b` with an empty key, and completed analysis of the synthetic sentence “Act now: everyone is choosing this plan.” This verifies browser CORS, configuration, inference, parsing, and rendering together. Model-generated spans and judgments remain model-dependent.
- All eight frontend entry points rendered. Rootle label and game heading verified. Resound export contents inspected; Riposte sequential undo verified; Reflex local calendar date verified without changing its seeded records.

## Residual boundaries

Local model quality, speed, context capacity, and tool-calling support vary. The tiny smoke-test model is not a recommendation for full analyses. Local Rector WebSearch is unavailable; WebFetch works with known URLs. Local file tools reject outside-project paths and `.git`, but Bash is deliberately a full shell. Hosted HTTPS pages may need different deployment arrangements to reach HTTP local model servers. No external-provider billing, production deployment, comprehensive model-quality evaluation, or medical inference was tested.
