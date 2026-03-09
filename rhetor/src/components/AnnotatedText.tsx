import { useMemo, useEffect, useRef } from 'react';
import type { AnalysisResult, Annotation, Category } from '../engine/types.ts';

interface AnnotatedTextProps {
  result: AnalysisResult;
  selectedAnnotation: Annotation | null;
  onSelectAnnotation: (a: Annotation | null) => void;
  hiddenCategories: Set<Category>;
  highlightedAnnotationId: string | null;
}

interface TextSegment {
  text: string;
  annotations: Annotation[];
  startOffset: number;
}

function severityOpacity(severity: string): number {
  switch (severity) {
    case 'benign': return 0.15;
    case 'moderate': return 0.30;
    case 'manipulative': return 0.50;
    default: return 0.20;
  }
}

function categoryColorRaw(cat: Category): string {
  switch (cat) {
    case 'logical_structural': return '107, 127, 153';
    case 'emotional_psychological': return '196, 154, 60';
    case 'social_authority': return '139, 111, 173';
    case 'linguistic_rhetorical': return '90, 158, 143';
  }
}

export default function AnnotatedText({
  result,
  selectedAnnotation,
  onSelectAnnotation,
  hiddenCategories,
  highlightedAnnotationId,
}: AnnotatedTextProps) {
  const highlightRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (highlightedAnnotationId && highlightRef.current) {
      highlightRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightedAnnotationId]);

  const visibleAnnotations = useMemo(
    () => result.annotations.filter(a => !hiddenCategories.has(a.category)),
    [result.annotations, hiddenCategories]
  );

  const segments = useMemo(() => {
    const raw = result.raw_text;
    if (visibleAnnotations.length === 0) {
      return [{ text: raw, annotations: [], startOffset: 0 }];
    }

    // Collect all boundary points
    const boundaries = new Set<number>();
    boundaries.add(0);
    boundaries.add(raw.length);
    for (const a of visibleAnnotations) {
      boundaries.add(Math.max(0, a.start_offset));
      boundaries.add(Math.min(raw.length, a.end_offset));
    }

    const sorted = Array.from(boundaries).sort((a, b) => a - b);
    const segs: TextSegment[] = [];

    for (let i = 0; i < sorted.length - 1; i++) {
      const start = sorted[i];
      const end = sorted[i + 1];
      if (start === end) continue;

      const overlapping = visibleAnnotations.filter(
        a => a.start_offset <= start && a.end_offset >= end
      );

      segs.push({
        text: raw.substring(start, end),
        annotations: overlapping,
        startOffset: start,
      });
    }

    return segs;
  }, [result.raw_text, visibleAnnotations]);

  return (
    <div className="text-[14px] leading-[1.8] whitespace-pre-wrap">
      {segments.map((seg, i) => {
        if (seg.annotations.length === 0) {
          return <span key={i}>{seg.text}</span>;
        }

        // Use the highest-severity annotation for background color
        const primary = seg.annotations.reduce((best, a) => {
          const order = { manipulative: 3, moderate: 2, benign: 1 };
          const aScore = order[a.severity] ?? 0;
          const bScore = order[best.severity] ?? 0;
          return aScore > bScore ? a : best;
        });

        const isSelected = selectedAnnotation && seg.annotations.some(a => a.id === selectedAnnotation.id);
        const isHighlighted = highlightedAnnotationId && seg.annotations.some(a => a.id === highlightedAnnotationId);
        const opacity = severityOpacity(primary.severity);
        const rgb = categoryColorRaw(primary.category);

        // If overlapping annotations from different categories, add split underline
        const uniqueCategories = [...new Set(seg.annotations.map(a => a.category))];
        const hasOverlap = uniqueCategories.length > 1;

        return (
          <span
            key={i}
            ref={isHighlighted ? highlightRef : undefined}
            onClick={() => onSelectAnnotation(primary)}
            className={`cursor-pointer transition-all rounded-sm ${
              isSelected ? 'ring-1 ring-[var(--color-text-primary)]' : ''
            } ${isHighlighted ? 'ring-2 ring-[var(--color-blue-accent)]' : ''}`}
            style={{
              backgroundColor: `rgba(${rgb}, ${isSelected || isHighlighted ? opacity + 0.15 : opacity})`,
              borderBottom: hasOverlap
                ? `2px solid var(--color-cat-${uniqueCategories[1] === 'logical_structural' ? 'logical' : uniqueCategories[1] === 'emotional_psychological' ? 'emotional' : uniqueCategories[1] === 'social_authority' ? 'social' : 'linguistic'})`
                : undefined,
            }}
            title={`${primary.technique_name} (${primary.severity})`}
          >
            {seg.text}
          </span>
        );
      })}
    </div>
  );
}
