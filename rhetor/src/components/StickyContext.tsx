import type { AnalysisSummary } from '../engine/types.ts';
import { getTechnique } from '../engine/taxonomy.ts';

interface StickyContextProps {
  summary: AnalysisSummary;
}

function densityColor(density: string): string {
  switch (density) {
    case 'sparse': return 'var(--color-green-semantic)';
    case 'moderate': return 'var(--color-amber-semantic)';
    case 'dense': return 'var(--color-red-semantic)';
    default: return 'var(--color-text-secondary)';
  }
}

export default function StickyContext({ summary }: StickyContextProps) {
  return (
    <div className="px-4 py-3 border-b border-[var(--color-border)] shrink-0">
      <p className="text-[13px] leading-snug mb-2">
        {summary.strategy_characterization}
      </p>
      <div className="flex items-center gap-3 flex-wrap">
        <span
          className="text-[11px] uppercase tracking-wide font-medium px-1.5 py-0.5 rounded"
          style={{
            color: densityColor(summary.overall_density),
            backgroundColor: `color-mix(in srgb, ${densityColor(summary.overall_density)} 12%, transparent)`,
          }}
        >
          {summary.overall_density}
        </span>
        {summary.primary_techniques.map(id => {
          const t = getTechnique(id);
          return t ? (
            <span
              key={id}
              className="text-[11px] px-1.5 py-0.5 rounded bg-[var(--color-surface)] text-[var(--color-text-secondary)] font-mono"
            >
              {id} {t.name}
            </span>
          ) : null;
        })}
      </div>
    </div>
  );
}
