import { useEffect, useMemo, useState } from 'react'
import type { Case, EngineResult, ParadigmPreset } from '../engine/types'
import { analyze, applyParadigm, isEngineReady, countNodes } from '../engine/store'
import { activeConflicts } from '../logic/wmt'

export interface AnalysisState {
  /** Result with What-If removals applied (equals baseline when none). */
  result: EngineResult | null
  /** Result for the full case, used to show what fell in What-If mode. */
  baseline: EngineResult | null
  error: string | null
  paradigmRejected: boolean
}

const EMPTY: AnalysisState = { result: null, baseline: null, error: null, paradigmRejected: false }

/**
 * Re-runs the engine (debounced) whenever the case, paradigm, What-If
 * removals, or round position change. One derived value, one place: the
 * previous design had three code paths writing results and they raced.
 */
export function useAnalysis(
  currentCase: Case | null,
  paradigm: string,
  customParadigms: ParadigmPreset[],
  removed: Set<string>,
  throughSpeech: number | null,
): AnalysisState {
  const [state, setState] = useState<AnalysisState>(EMPTY)
  const nodes = currentCase?.nodes
  const speeches = currentCase?.speeches
  const caseId = currentCase?.meta.id
  const domain = currentCase?.meta.domain
  // Solver conflicts only count while they match the current formulas.
  const conflicts = useMemo(() => (currentCase ? activeConflicts(currentCase) : []), [currentCase])

  useEffect(() => {
    if (!nodes || !caseId || !domain || !isEngineReady()) return
    // Keystone search is quadratic in the case size: on big cases, wait for a
    // real pause in typing before re-running it.
    const size = countNodes(nodes) + (speeches ?? []).reduce((n, s) => n + countNodes(s.nodes), 0)
    const delay = size > 400 ? 450 : size > 200 ? 250 : 120
    const timer = setTimeout(() => {
      const paradigmOk = applyParadigm(paradigm, customParadigms)
      if (!paradigmOk) applyParadigm('tabula_rasa')
      const activeSpeeches = (speeches ?? []).slice(0, throughSpeech === null ? undefined : throughSpeech + 1)
      try {
        const baseline = analyze({ caseId, domain, nodes, speeches: activeSpeeches, conflicts })
        const result = removed.size
          ? analyze({ caseId, domain, nodes, speeches: activeSpeeches, removed, conflicts })
          : baseline
        setState({ result, baseline, error: null, paradigmRejected: !paradigmOk })
      } catch (err) {
        setState(s => ({ ...s, error: err instanceof Error ? err.message : String(err), paradigmRejected: !paradigmOk }))
      }
    }, delay)
    return () => clearTimeout(timer)
  }, [nodes, speeches, conflicts, caseId, domain, paradigm, customParadigms, removed, throughSpeech])

  return state
}
