/* Riposte's logic-check worker. Adapted from world-model-trajectories
   (bananawalnut/world-model-trajectories@0440d59, site/papers/worker.js):
   one fresh worker per request, terminated by the host on every outcome.

   The 34 MB Z3 binary is not committed here. It is fetched from jsDelivr
   (z3-solver@4.16.0, the exact build WMT vendors) and checked against the
   SHA-256 pinned in WMT's runtime manifest before it is instantiated. A
   local copy at ./z3/z3-built.wasm is used instead when one is present. */
const Z3_VERSION = '4.16.0'
const Z3_CDN = `https://cdn.jsdelivr.net/npm/z3-solver@${Z3_VERSION}/build/z3-built.wasm`
const here = path => new URL(path, self.location.href).href

async function sha256Hex(buffer) {
  const digest = await crypto.subtle.digest('SHA-256', buffer)
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
}

async function pinnedZ3Wasm(expected) {
  // An optional local copy first. Static hosts often answer a missing file
  // with the app's index.html, so only an actual wasm response counts.
  try {
    const local = await fetch(here('./z3/z3-built.wasm'), { credentials: 'omit' })
    const type = local.headers.get('content-type') || ''
    if (local.ok && type.includes('wasm')) {
      const bytes = await local.arrayBuffer()
      if (await sha256Hex(bytes) === expected) return bytes
    }
  } catch { /* no local copy */ }
  let response
  try { response = await fetch(Z3_CDN, { credentials: 'omit' }) } catch {
    throw new Error('Could not download the Z3 solver. Check the network connection and try again.')
  }
  if (!response.ok) throw new Error(`Could not download the Z3 solver (HTTP ${response.status}).`)
  const bytes = await response.arrayBuffer()
  const actual = await sha256Hex(bytes)
  if (actual !== expected) throw new Error(`Refusing the Z3 binary from jsDelivr: its SHA-256 (${actual.slice(0, 12)}…) does not match the pinned build.`)
  return bytes
}

self.onmessage = async ({ data: { action, payload, limits } }) => {
  try {
    if (!self.crossOriginIsolated) throw Object.assign(new Error('The solver needs cross-origin isolation (SharedArrayBuffer).'), { code: 'not_isolated' })
    const manifest = await fetch(here('./sdk/runtime/manifest.json'), { credentials: 'omit' }).then(r => {
      if (!r.ok) throw new Error('WMT runtime manifest unavailable.')
      return r.json()
    })
    const wasmBinary = await pinnedZ3Wasm(manifest.solverWasmSha256)
    importScripts(here('./z3/z3-built.js'))
    const initOriginal = self.initZ3
    self.initZ3 = options => initOriginal({
      ...options,
      wasmBinary,
      mainScriptUrlOrBlob: here('./z3/z3-built.js'),
    })
    const [{ default: init, WmtEngine }, { default: z3Module }, { createAnalysisRunner, lowLevelEvaluator }] = await Promise.all([
      import('./sdk/runtime/wmt_core.js'),
      import('./z3/z3-solver.bundle.mjs'),
      import('./sdk/analysis.mjs'),
    ])
    await init()
    const z = await (z3Module.init || z3Module.default?.init)()
    const runner = createAnalysisRunner({ createEngine: () => new WmtEngine(), evaluate: lowLevelEvaluator(z.Z3, z.em), runtime: manifest })
    let value
    if (action === 'analyze') value = await runner.analyze(payload.ir, limits)
    else if (action === 'consistency') value = await runner.consistency(payload.ir, limits)
    else throw new Error('Unknown logic-check operation.')
    self.postMessage({ type: 'wmt.sdk.reply/1', ok: true, value })
  } catch (error) {
    self.postMessage({ type: 'wmt.sdk.reply/1', ok: false, error: String(error?.message ?? error), code: error?.code ?? 'error' })
  }
}
