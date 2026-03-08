import type { AdaptationNote, Skill } from '../engine/types';

interface AnnotationCardProps {
  note: AdaptationNote;
  skills: Skill[];
}

export default function AnnotationCard({ note, skills }: AnnotationCardProps) {
  const addressedSkills = skills.filter((s) =>
    note.skills_addressed.includes(s.id)
  );

  return (
    <div className="py-3 border-b border-[var(--color-border)] last:border-b-0">
      <div className="flex items-start gap-3 text-[13px]">
        <span className="line-through text-[var(--color-text-secondary)] flex-1">
          {note.original_segment}
        </span>
        <span className="text-[var(--color-text-secondary)] select-none shrink-0">
          &rarr;
        </span>
        <span className="font-medium text-[var(--color-text-primary)] flex-1">
          {note.adapted_segment}
        </span>
      </div>

      <p className="mt-1.5 text-[12px] text-[var(--color-text-secondary)] leading-snug">
        {note.rationale}
      </p>

      {note.tension_resolution && (
        <p className="mt-1 text-[12px] text-[var(--color-amber-semantic)] leading-snug">
          Tension: {note.tension_resolution}
        </p>
      )}

      {addressedSkills.length > 0 && (
        <div className="flex gap-1.5 mt-2">
          {addressedSkills.map((s) => (
            <span
              key={s.id}
              className={`px-1.5 py-0.5 text-[10px] font-mono border ${
                s.domain === 'ela'
                  ? 'border-[var(--color-blue-accent)]/40 text-[var(--color-blue-accent)]'
                  : 'border-[var(--color-green-semantic)]/40 text-[var(--color-green-semantic)]'
              }`}
            >
              {s.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
