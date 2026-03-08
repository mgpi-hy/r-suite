import type { Skill } from '../engine/types';

interface SkillChipProps {
  skill: Skill;
  selected: boolean;
  disabled: boolean;
  onToggle: () => void;
}

export default function SkillChip({
  skill,
  selected,
  disabled,
  onToggle,
}: SkillChipProps) {
  const domainBorder = skill.domain === 'ela'
    ? 'border-l-[var(--color-blue-accent)]'
    : 'border-l-[var(--color-green-semantic)]';

  return (
    <button
      onClick={onToggle}
      disabled={disabled && !selected}
      title={skill.description}
      className={`
        group relative z-0 hover:z-20 focus:z-20 text-left px-2.5 py-1 text-[12px] border border-l-2
        transition-colors cursor-pointer
        ${domainBorder}
        ${selected
          ? 'bg-[var(--color-blue-accent)] text-white border-[var(--color-blue-accent)]'
          : disabled
            ? 'opacity-40 cursor-not-allowed border-[var(--color-border)] text-[var(--color-text-secondary)]'
            : 'border-[var(--color-border)] text-[var(--color-text-primary)] hover:bg-[var(--color-surface)]'
        }
      `}
    >
      {skill.label}
      <span
        className={`
          pointer-events-none absolute left-0 top-full mt-1 z-10
          w-48 px-2.5 py-1.5 text-[11px] leading-snug
          bg-[var(--color-text-primary)] text-[var(--color-bg)]
          opacity-0 group-hover:opacity-100 group-focus:opacity-100
          transition-opacity
        `}
      >
        {skill.description}
      </span>
    </button>
  );
}
