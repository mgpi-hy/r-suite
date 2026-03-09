import type { Skill } from '../engine/types';

interface SkillChipProps {
  skill: Skill;
  selected: boolean;
  disabled: boolean;
  onToggle: () => void;
}

export default function SkillChip({ skill, selected, disabled, onToggle }: SkillChipProps) {
  const domainColor = skill.domain === 'ela' ? 'var(--color-ela)' : '#3a7d44';

  return (
    <button
      onClick={onToggle}
      disabled={disabled && !selected}
      title={skill.description}
      className={`
        group relative z-0 hover:z-20 focus:z-20 text-left px-2 py-0.5 text-[11px] border transition-colors cursor-pointer
        ${selected
          ? 'text-[var(--color-bg)] font-medium'
          : disabled
            ? 'opacity-30 cursor-not-allowed border-[var(--color-border)] text-[var(--color-text-secondary)]'
            : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-elevated)]'
        }
      `}
      style={selected ? { backgroundColor: domainColor, borderColor: domainColor } : { borderLeftColor: domainColor, borderLeftWidth: '2px' }}
    >
      {skill.label}
      <span
        className="pointer-events-none absolute left-0 top-full mt-1 z-30 w-52 px-2.5 py-1.5 text-[10px] leading-snug bg-[var(--color-surface-elevated)] text-[var(--color-text-primary)] border border-[var(--color-border)] opacity-0 group-hover:opacity-100 transition-opacity"
      >
        {skill.description}
      </span>
    </button>
  );
}
