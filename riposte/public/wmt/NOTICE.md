# Vendored logic checker

These files come from [world-model-trajectories](https://github.com/bananawalnut/world-model-trajectories)
at commit `0440d59` (branch `spike/pluggable-browser-kernels`), Zenith's consistency
checker: a typed many-sorted first-order IR, an IR-to-SMT-LIB2 compiler (`wmt-core`,
Rust/Wasm) and MARCO enumeration of minimal conflicts over Z3.

| Path | Source | License |
|---|---|---|
| `sdk/*.mjs`, `sdk/runtime/*` | `site/sdk/` | MIT OR Apache-2.0 (per the project README) |
| `z3/z3-built.js`, `z3/z3-solver.bundle.mjs` | `site/vendor/z3/` (z3-solver 4.16.0) | MIT, see `z3/Z3-LICENSE.txt` |
| `../coi-serviceworker.min.js` (at the app root so its scope covers the page) | `site/` | MIT, see `COI-LICENSE.txt` |
| `worker.js` | adapted from `site/papers/worker.js` | as above |

`z3-built.wasm` (34 MB) is not vendored. The worker downloads
`z3-solver@4.16.0/build/z3-built.wasm` from jsDelivr and refuses it unless its SHA-256
equals `solverWasmSha256` in `sdk/runtime/manifest.json`
(`a4bd752d…f3695`, the same bytes WMT vendors). Drop a copy at `z3/z3-built.wasm`
to run fully offline; the same check applies.

To update: copy the files above from a newer WMT commit, keep `manifest.json` in step
with the runtime, and rerun Riposte's logic check on a known conflict.
