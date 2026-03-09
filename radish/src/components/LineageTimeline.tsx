import type { EtymologyStage } from '../engine/types'
import { FAMILY_COLORS, FAMILY_COLORS_LIGHT } from '../engine/types'

interface LineageTimelineProps {
  stages: EtymologyStage[]
  onStageClick: (stage: EtymologyStage) => void
  selectedStage: EtymologyStage | null
}

export function LineageTimeline({ stages, onStageClick, selectedStage }: LineageTimelineProps) {
  if (!stages.length) {
    return (
      <div className="text-sm text-[var(--color-fg-dim)] italic px-2 py-4">
        No etymology stages available.
      </div>
    )
  }

  const ordered = [...stages]

  return (
    <div className="relative py-2">
      {/* Vertical connecting line */}
      <div
        className="absolute left-[14px] top-6 bottom-6 w-px"
        style={{ backgroundColor: 'var(--color-border)' }}
      />

      {ordered.map((stage, i) => {
        const color = FAMILY_COLORS[stage.language.family] || FAMILY_COLORS.Other
        const bgColor = FAMILY_COLORS_LIGHT[stage.language.family] || FAMILY_COLORS_LIGHT.Other
        const isSelected = selectedStage === stage

        return (
          <div key={`${stage.form}-${stage.language.code}-${i}`}>
            {i > 0 && stages[i - 1].semantic_shift && (
              <div className="ml-8 my-1 text-xs text-[var(--color-fg-dim)] italic font-mono leading-tight">
                {stages[i - 1].semantic_shift}
              </div>
            )}

            <button
              onClick={() => onStageClick(stage)}
              className={`w-full text-left flex items-start gap-3 px-1 py-2 transition-colors cursor-pointer group ${
                isSelected ? 'bg-[var(--color-bg-secondary)]' : 'hover:bg-[var(--color-bg-secondary)]/50'
              }`}
            >
              {/* Timeline dot */}
              <div className="relative mt-1.5 flex-shrink-0">
                <div
                  className="w-[10px] h-[10px] rounded-full border-2"
                  style={{
                    borderColor: color,
                    backgroundColor: isSelected ? color : bgColor,
                  }}
                />
              </div>

              {/* Stage content */}
              <div className="min-w-0 flex-1">
                <div
                  className="font-mono text-sm font-semibold leading-tight truncate"
                  style={{ color }}
                >
                  {stage.form}
                </div>

                <div className="text-xs text-[var(--color-fg-dim)] mt-0.5">
                  {stage.language.name}
                  {stage.period && (
                    <span className="ml-1 opacity-70">({stage.period})</span>
                  )}
                </div>

                <div className="text-xs text-[var(--color-fg)] mt-0.5 leading-snug truncate">
                  "{stage.meaning}"
                </div>
              </div>
            </button>
          </div>
        )
      })}
    </div>
  )
}
