import type { ContentType } from '../engine/types';
import { ELA_SKILLS, MATH_SKILLS, ALL_SKILLS, getMismatches, getInteraction } from '../engine/taxonomy';
import SkillChip from './SkillChip';
import WarningBanner from './WarningBanner';

interface ControlPanelProps {
  gradeLevel: number;
  audienceAge: number;
  selectedSkills: string[];
  contentType: ContentType;
  onGradeChange: (grade: number) => void;
  onAgeChange: (age: number) => void;
  onSkillToggle: (skillId: string) => void;
  onGenerate: () => void;
  isLoading: boolean;
  warnings: string[];
  teacherNotes: string;
  onTeacherNotesChange: (notes: string) => void;
}

function gradeLabel(g: number): string {
  return g === 0 ? 'K' : String(g);
}

export default function ControlPanel({
  gradeLevel,
  audienceAge,
  selectedSkills,
  contentType,
  onGradeChange,
  onAgeChange,
  onSkillToggle,
  onGenerate,
  isLoading,
  warnings,
  teacherNotes,
  onTeacherNotesChange,
}: ControlPanelProps) {
  const maxSelected = selectedSkills.length >= 3;
  const canGenerate = selectedSkills.length > 0 && !isLoading;

  // Live warnings for current skill selection
  const mismatches = getMismatches(contentType, selectedSkills);
  const tensions: string[] = [];
  for (let i = 0; i < selectedSkills.length; i++) {
    for (let j = i + 1; j < selectedSkills.length; j++) {
      const interaction = getInteraction(selectedSkills[i], selectedSkills[j]);
      if (interaction?.type === 'tensioned') {
        tensions.push(interaction.resolution);
      }
    }
  }

  const liveWarnings = [
    ...mismatches.map((m) => m.warning),
    ...tensions,
  ];

  // Deduplicate: prefer live warnings over prop warnings
  const seen = new Set<string>();
  const allWarnings: string[] = [];
  for (const w of [...liveWarnings, ...warnings]) {
    if (!seen.has(w)) {
      seen.add(w);
      allWarnings.push(w);
    }
  }

  return (
    <div className="flex flex-col h-full overflow-y-auto">
      {/* Grade Level */}
      <section className="px-4 py-3 border-b border-[var(--color-border)]">
        <label className="block text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)] mb-2">
          Grade Level
        </label>
        <div className="flex items-center gap-3">
          <input
            type="range"
            min={0}
            max={12}
            value={gradeLevel}
            onChange={(e) => onGradeChange(Number(e.target.value))}
            className="flex-1 accent-[var(--color-blue-accent)]"
          />
          <span className="font-mono text-[14px] w-6 text-center text-[var(--color-text-primary)]">
            {gradeLabel(gradeLevel)}
          </span>
        </div>
      </section>

      {/* Audience Age */}
      <section className="px-4 py-3 border-b border-[var(--color-border)]">
        <label className="block text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)] mb-2">
          Audience Age
        </label>
        <input
          type="number"
          min={5}
          max={18}
          value={audienceAge}
          onChange={(e) => onAgeChange(Number(e.target.value))}
          className="w-16 px-2 py-1 font-mono text-[14px] bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-blue-accent)]"
        />
      </section>

      {/* Skills */}
      <section className="px-4 py-3 border-b border-[var(--color-border)] flex-1 min-h-0 overflow-y-auto">
        <label className="block text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)] mb-2">
          Skills <span className="normal-case">({selectedSkills.length}/3)</span>
        </label>

        <div className="mb-3">
          <p className="text-[10px] uppercase tracking-wider text-[var(--color-blue-accent)] mb-1.5 font-medium">
            ELA
          </p>
          <div className="flex flex-wrap gap-1.5">
            {ELA_SKILLS.map((skill) => (
              <SkillChip
                key={skill.id}
                skill={skill}
                selected={selectedSkills.includes(skill.id)}
                disabled={maxSelected}
                onToggle={() => onSkillToggle(skill.id)}
              />
            ))}
          </div>
        </div>

        <div>
          <p className="text-[10px] uppercase tracking-wider text-[var(--color-green-semantic)] mb-1.5 font-medium">
            Math
          </p>
          <div className="flex flex-wrap gap-1.5">
            {MATH_SKILLS.map((skill) => (
              <SkillChip
                key={skill.id}
                skill={skill}
                selected={selectedSkills.includes(skill.id)}
                disabled={maxSelected}
                onToggle={() => onSkillToggle(skill.id)}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Warnings */}
      {allWarnings.length > 0 && (
        <div className="px-4 py-2">
          <WarningBanner warnings={allWarnings} />
        </div>
      )}

      {/* Teacher Notes */}
      <section className="px-4 py-3 border-b border-[var(--color-border)]">
        <label className="block text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)] mb-1.5">
          Teacher Notes <span className="normal-case">(optional)</span>
        </label>
        <textarea
          value={teacherNotes}
          onChange={(e) => onTeacherNotesChange(e.target.value)}
          rows={3}
          placeholder="Additional context for adaptation..."
          className="w-full resize-none bg-[var(--color-surface)] border border-[var(--color-border)] px-2.5 py-1.5 text-[12px] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-secondary)] placeholder:opacity-50 focus:outline-none focus:border-[var(--color-blue-accent)]"
        />
      </section>

      {/* Generate */}
      <div className="px-4 py-3">
        <button
          onClick={onGenerate}
          disabled={!canGenerate}
          className={`w-full py-2 text-[13px] font-medium transition-colors ${
            canGenerate
              ? 'bg-[var(--color-text-primary)] text-[var(--color-bg)] hover:opacity-90 cursor-pointer'
              : 'bg-[var(--color-border)] text-[var(--color-text-secondary)] cursor-not-allowed'
          }`}
        >
          {isLoading ? (
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-3 border-2 border-[var(--color-bg)] border-t-transparent rounded-full animate-spin" />
              Adapting...
            </span>
          ) : (
            'Generate Adaptation'
          )}
        </button>
      </div>
    </div>
  );
}

export { ALL_SKILLS };
