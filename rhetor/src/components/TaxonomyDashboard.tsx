import type { AnalysisSummary, Category } from '../engine/types.ts';
import { CATEGORIES, getTechnique } from '../engine/taxonomy.ts';

interface TaxonomyDashboardProps {
  summary: AnalysisSummary;
  hiddenCategories: Set<Category>;
  onToggleCategory: (cat: Category) => void;
  isLoading: boolean;
}

function categoryColorVar(cat: Category): string {
  switch (cat) {
    case 'logical_structural': return 'var(--color-cat-logical)';
    case 'emotional_psychological': return 'var(--color-cat-emotional)';
    case 'social_authority': return 'var(--color-cat-social)';
    case 'linguistic_rhetorical': return 'var(--color-cat-linguistic)';
  }
}

export default function TaxonomyDashboard({
  summary,
  hiddenCategories,
  onToggleCategory,
  isLoading,
}: TaxonomyDashboardProps) {
  const maxCount = Math.max(1, ...Object.values(summary.category_distribution));

  return (
    <div className={`px-4 py-3 border-b border-[var(--color-border)] min-h-0 overflow-y-auto ${isLoading ? 'opacity-50' : ''}`}>
      {isLoading && (
        <div className="text-[11px] text-[var(--color-text-secondary)] mb-2 uppercase tracking-wide">
          Re-analyzing...
        </div>
      )}

      {/* Category distribution */}
      <div className="mb-4">
        <h3 className="text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)] mb-2">
          Distribution
        </h3>
        <div className="space-y-1.5">
          {CATEGORIES.map((cat, i) => {
            const count = summary.category_distribution[cat.id] ?? 0;
            const hidden = hiddenCategories.has(cat.id);
            const width = maxCount > 0 ? (count / maxCount) * 100 : 0;

            return (
              <button
                key={cat.id}
                onClick={() => onToggleCategory(cat.id)}
                className={`w-full flex items-center gap-2 group cursor-pointer ${hidden ? 'opacity-30' : ''}`}
                title={`${cat.label} (${count}) — press ${i + 1} to toggle`}
              >
                <span className="text-[11px] text-[var(--color-text-secondary)] w-5 text-right font-mono shrink-0">
                  {count}
                </span>
                <div className="flex-1 h-3 bg-[var(--color-surface)] rounded overflow-hidden">
                  <div
                    className="h-full rounded transition-all"
                    style={{
                      width: `${width}%`,
                      backgroundColor: categoryColorVar(cat.id),
                      opacity: hidden ? 0.3 : 0.7,
                    }}
                  />
                </div>
                <span className="text-[10px] text-[var(--color-text-secondary)] w-16 truncate text-left">
                  {cat.label.split(' / ')[0]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interaction pairs */}
      {summary.interaction_pairs.length > 0 && (
        <div className="mb-4">
          <h3 className="text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)] mb-2">
            Interactions
          </h3>
          <div className="space-y-2">
            {summary.interaction_pairs.map((pair, i) => {
              const tA = getTechnique(
                summary.primary_techniques.find(id => {
                  const annId = pair.technique_a;
                  return annId.includes(id) || id === annId;
                }) ?? pair.technique_a
              );
              const tB = getTechnique(
                summary.primary_techniques.find(id => {
                  const annId = pair.technique_b;
                  return annId.includes(id) || id === annId;
                }) ?? pair.technique_b
              );

              return (
                <div key={i} className="text-[12px]">
                  <div className="flex items-center gap-1 mb-0.5">
                    <span className="font-mono text-[11px] px-1 rounded bg-[var(--color-surface)]">
                      {tA?.name ?? pair.technique_a}
                    </span>
                    <span className="text-[var(--color-text-secondary)]">+</span>
                    <span className="font-mono text-[11px] px-1 rounded bg-[var(--color-surface)]">
                      {tB?.name ?? pair.technique_b}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--color-text-secondary)] leading-snug pl-1">
                    {pair.effect}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Divergence flags */}
      {summary.divergence_flags.length > 0 && (
        <div>
          <h3 className="text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)] mb-2">
            Divergence
          </h3>
          <div className="space-y-2">
            {summary.divergence_flags.map((flag, i) => (
              <div
                key={i}
                className="p-2.5 rounded text-[12px] border"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--color-amber-semantic) 8%, transparent)',
                  borderColor: 'color-mix(in srgb, var(--color-amber-semantic) 25%, transparent)',
                }}
              >
                <div className="flex items-start gap-2 mb-1.5">
                  <span className={`text-[10px] uppercase tracking-wide font-medium px-1 py-0.5 rounded ${
                    flag.severity === 'significant'
                      ? 'text-[var(--color-red-semantic)] bg-[color-mix(in_srgb,var(--color-red-semantic)_10%,transparent)]'
                      : 'text-[var(--color-amber-semantic)] bg-[color-mix(in_srgb,var(--color-amber-semantic)_10%,transparent)]'
                  }`}>
                    {flag.severity}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 mb-1.5">
                  <div>
                    <span className="text-[10px] text-[var(--color-text-secondary)] uppercase tracking-wide">Tone</span>
                    <p className="text-[11px] leading-snug">{flag.tonal_signal}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-[var(--color-text-secondary)] uppercase tracking-wide">Structure</span>
                    <p className="text-[11px] leading-snug">{flag.structural_signal}</p>
                  </div>
                </div>
                <p className="text-[11px] text-[var(--color-text-secondary)] leading-snug">
                  {flag.explanation}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
