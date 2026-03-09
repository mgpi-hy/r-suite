import type { Annotation, AnalysisResult } from '../engine/types.ts';
import { getCategoryLabel, getCategoryColor } from '../engine/taxonomy.ts';

interface DetailPanelProps {
  annotation: Annotation | null;
  result: AnalysisResult | null;
  onHighlightAnnotation: (id: string | null) => void;
  onSelectAnnotation: (a: Annotation | null) => void;
}

function severityBadge(severity: string) {
  const colors: Record<string, { text: string; bg: string }> = {
    benign: { text: 'var(--color-green-semantic)', bg: 'color-mix(in srgb, var(--color-green-semantic) 10%, transparent)' },
    moderate: { text: 'var(--color-amber-semantic)', bg: 'color-mix(in srgb, var(--color-amber-semantic) 10%, transparent)' },
    manipulative: { text: 'var(--color-red-semantic)', bg: 'color-mix(in srgb, var(--color-red-semantic) 10%, transparent)' },
  };
  const c = colors[severity] ?? colors.moderate;

  return (
    <span
      className="text-[10px] uppercase tracking-wide font-medium px-1.5 py-0.5 rounded"
      style={{ color: c.text, backgroundColor: c.bg }}
    >
      {severity}
    </span>
  );
}

function dependenceBadge(dep: string) {
  return (
    <span className="text-[10px] uppercase tracking-wide text-[var(--color-text-secondary)] px-1.5 py-0.5 rounded bg-[var(--color-surface)]">
      {dep}
    </span>
  );
}

export default function DetailPanel({
  annotation,
  result,
  onHighlightAnnotation,
  onSelectAnnotation,
}: DetailPanelProps) {
  if (!annotation) {
    return (
      <div className="px-4 py-6 flex-1 flex items-center justify-center">
        <p className="text-[12px] text-[var(--color-text-secondary)] text-center">
          Click an annotation in the text to see details.
        </p>
      </div>
    );
  }

  const interactingAnnotations = result?.annotations.filter(
    a => annotation.interacts_with.includes(a.id)
  ) ?? [];

  return (
    <div className="px-4 py-3 flex-1 overflow-y-auto min-h-0">
      {/* Technique header */}
      <div className="mb-3">
        <div className="flex items-center gap-2 mb-1">
          <span
            className="text-[12px] font-mono font-medium px-1.5 py-0.5 rounded"
            style={{
              color: getCategoryColor(annotation.category),
              backgroundColor: `color-mix(in srgb, ${getCategoryColor(annotation.category)} 12%, transparent)`,
            }}
          >
            {annotation.technique_id}
          </span>
          <span className="text-[14px] font-medium">{annotation.technique_name}</span>
        </div>
        <span className="text-[11px] text-[var(--color-text-secondary)]">
          {getCategoryLabel(annotation.category)}
        </span>
      </div>

      {/* Badges */}
      <div className="flex items-center gap-2 mb-3">
        {severityBadge(annotation.severity)}
        {dependenceBadge(annotation.structural_dependence)}
      </div>

      {/* Explanation */}
      <div className="mb-4">
        <h4 className="text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)] mb-1">
          Explanation
        </h4>
        <p className="text-[13px] leading-relaxed">
          {annotation.explanation}
        </p>
      </div>

      {/* Interactions */}
      {interactingAnnotations.length > 0 && (
        <div>
          <h4 className="text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)] mb-1.5">
            Interacts with
          </h4>
          <div className="space-y-1.5">
            {interactingAnnotations.map(a => (
              <button
                key={a.id}
                onClick={() => {
                  onSelectAnnotation(a);
                  onHighlightAnnotation(a.id);
                }}
                onMouseEnter={() => onHighlightAnnotation(a.id)}
                onMouseLeave={() => onHighlightAnnotation(null)}
                className="w-full text-left flex items-center gap-2 px-2 py-1.5 rounded hover:bg-[var(--color-surface)] cursor-pointer transition-colors"
              >
                <span
                  className="text-[11px] font-mono px-1 rounded"
                  style={{
                    color: getCategoryColor(a.category),
                    backgroundColor: `color-mix(in srgb, ${getCategoryColor(a.category)} 12%, transparent)`,
                  }}
                >
                  {a.technique_id}
                </span>
                <span className="text-[12px] truncate">{a.technique_name}</span>
                {severityBadge(a.severity)}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
