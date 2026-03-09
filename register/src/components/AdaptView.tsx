import { useMemo, useState } from 'react';
import type { ContentType, AdaptationResponse } from '../engine/types';
import { PRESETS } from '../engine/presets';
import { ELA_SKILLS, MATH_SKILLS, getMismatches, getInteraction } from '../engine/taxonomy';
import SkillChip from './SkillChip';
import WarningBanner from './WarningBanner';
import ResultPanel from './ResultPanel';

const CONTENT_TYPES: { id: ContentType; label: string }[] = [
  { id: 'reading_passage', label: 'Reading Passage' },
  { id: 'word_problem', label: 'Word Problem' },
  { id: 'science_text', label: 'Science' },
  { id: 'social_studies_text', label: 'Social Studies' },
  { id: 'procedural_text', label: 'Procedural' },
];

interface AdaptViewProps {
  content: string;
  onContentChange: (v: string) => void;
  contentType: ContentType;
  onContentTypeChange: (v: ContentType) => void;
  gradeLevel: number;
  onGradeChange: (v: number) => void;
  audienceAge: number;
  onAgeChange: (v: number) => void;
  selectedSkills: string[];
  onSkillToggle: (id: string) => void;
  teacherNotes: string;
  onTeacherNotesChange: (v: string) => void;
  ellMode: boolean;
  onEllModeChange: (v: boolean) => void;
  widaLevel: number;
  onWidaLevelChange: (v: number) => void;
  activePreset: string;
  onPresetChange: (id: string) => void;
  isLoading: boolean;
  result: AdaptationResponse | null;
  warnings: string[];
  onGenerate: () => void;
}

function gradeLabel(g: number): string {
  return g === 0 ? 'K' : String(g);
}

export default function AdaptView(props: AdaptViewProps) {
  const {
    content, onContentChange, contentType, onContentTypeChange,
    gradeLevel, onGradeChange, audienceAge, onAgeChange,
    selectedSkills, onSkillToggle, teacherNotes, onTeacherNotesChange,
    ellMode, onEllModeChange, widaLevel, onWidaLevelChange,
    activePreset, onPresetChange, isLoading, result, warnings, onGenerate,
  } = props;

  const [skillsExpanded, setSkillsExpanded] = useState(true);

  const wordCount = useMemo(() => {
    const trimmed = content.trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).length;
  }, [content]);

  const maxSelected = selectedSkills.length >= 3;
  const canGenerate = content.trim().length > 0 && selectedSkills.length > 0 && !isLoading;

  // Live warnings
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
  const liveWarnings = [...mismatches.map((m) => m.warning), ...tensions];
  const allWarnings = [...new Set([...liveWarnings, ...warnings])];

  return (
    <div className="flex flex-col h-full">
      {/* Top controls bar */}
      <div className="flex items-center gap-4 px-4 py-2 border-b border-[var(--color-border)] bg-[var(--color-surface)]">
        {/* Content type */}
        <div className="flex gap-0">
          {CONTENT_TYPES.map((ct) => (
            <button
              key={ct.id}
              onClick={() => onContentTypeChange(ct.id)}
              className={`px-3 py-1 text-[11px] font-medium uppercase tracking-wide transition-colors cursor-pointer ${
                contentType === ct.id
                  ? 'bg-[var(--color-text-primary)] text-[var(--color-bg)]'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-elevated)]'
              }`}
            >
              {ct.label}
            </button>
          ))}
        </div>

        <div className="w-px h-5 bg-[var(--color-border)]" />

        {/* Preset */}
        <select
          value={activePreset}
          onChange={(e) => onPresetChange(e.target.value)}
          className="bg-[var(--color-surface-elevated)] border border-[var(--color-border)] text-[var(--color-text-primary)] text-[11px] px-2 py-1 cursor-pointer focus:outline-none focus:border-[var(--color-accent)]"
        >
          {PRESETS.map((p) => (
            <option key={p.id} value={p.id}>{p.label}</option>
          ))}
        </select>

        <div className="w-px h-5 bg-[var(--color-border)]" />

        {/* Grade */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-wide text-[var(--color-text-secondary)]">Grade</span>
          <input
            type="range"
            min={0}
            max={12}
            value={gradeLevel}
            onChange={(e) => onGradeChange(Number(e.target.value))}
            className="w-24"
          />
          <span className="text-[13px] font-bold text-[var(--color-accent)] w-5 text-center">
            {gradeLabel(gradeLevel)}
          </span>
        </div>

        <div className="w-px h-5 bg-[var(--color-border)]" />

        {/* Age */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-wide text-[var(--color-text-secondary)]">Age</span>
          <input
            type="number"
            min={5}
            max={18}
            value={audienceAge}
            onChange={(e) => onAgeChange(Number(e.target.value))}
            className="w-12 px-1 py-0.5 text-[13px] bg-[var(--color-surface-elevated)] border border-[var(--color-border)] text-[var(--color-text-primary)] text-center focus:outline-none focus:border-[var(--color-accent)]"
          />
        </div>

        <div className="w-px h-5 bg-[var(--color-border)]" />

        {/* ELL toggle */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => onEllModeChange(!ellMode)}
            className={`px-2 py-0.5 text-[10px] uppercase tracking-wide font-medium transition-colors cursor-pointer ${
              ellMode
                ? 'bg-[var(--color-pine-cyan)] text-[var(--color-bg)]'
                : 'text-[var(--color-text-secondary)] border border-[var(--color-border)] hover:text-[var(--color-text-primary)]'
            }`}
          >
            ELL
          </button>
          {ellMode && (
            <select
              value={widaLevel}
              onChange={(e) => onWidaLevelChange(Number(e.target.value))}
              className="bg-[var(--color-surface-elevated)] border border-[var(--color-border)] text-[var(--color-text-primary)] text-[11px] px-1 py-0.5 cursor-pointer focus:outline-none"
            >
              {[1, 2, 3, 4, 5, 6].map((l) => (
                <option key={l} value={l}>WIDA {l}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Main content area: input | output */}
      <div className="flex-1 min-h-0 flex">
        {/* Input column */}
        <div className="w-1/2 flex flex-col border-r border-[var(--color-border)]">
          <div className="relative flex-1 min-h-0">
            <textarea
              value={content}
              onChange={(e) => onContentChange(e.target.value)}
              placeholder="Paste your content here..."
              spellCheck={false}
              className="w-full h-full resize-none bg-transparent px-4 py-3 text-[13px] leading-relaxed text-[var(--color-text-primary)] placeholder:text-[var(--color-text-secondary)] placeholder:opacity-40 focus:outline-none"
            />
            <span className="absolute bottom-2 right-3 text-[10px] text-[var(--color-text-secondary)] select-none">
              {wordCount} words
            </span>
          </div>

          {/* Teacher notes */}
          <div className="border-t border-[var(--color-border)]">
            <textarea
              value={teacherNotes}
              onChange={(e) => onTeacherNotesChange(e.target.value)}
              rows={2}
              placeholder="Teacher notes (optional)..."
              className="w-full resize-none bg-[var(--color-surface)] px-4 py-2 text-[12px] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-secondary)] placeholder:opacity-40 focus:outline-none"
            />
          </div>
        </div>

        {/* Output column */}
        <div className="w-1/2 flex flex-col">
          <ResultPanel
            original={content}
            result={result}
            isLoading={isLoading}
          />
        </div>
      </div>

      {/* Skills bar + generate */}
      <div className="border-t border-[var(--color-border)] bg-[var(--color-surface)]">
        {/* Skills toggle header */}
        <button
          onClick={() => setSkillsExpanded(!skillsExpanded)}
          className="w-full flex items-center justify-between px-4 py-1.5 cursor-pointer hover:bg-[var(--color-surface-elevated)] transition-colors"
        >
          <span className="text-[10px] uppercase tracking-wide text-[var(--color-text-secondary)]">
            Skills ({selectedSkills.length}/3)
          </span>
          <span className="text-[10px] text-[var(--color-text-secondary)]">
            {skillsExpanded ? '\u25BE' : '\u25B8'}
          </span>
        </button>

        {skillsExpanded && (
          <div className="px-4 pb-2">
            <div className="mb-2">
              <p className="text-[9px] uppercase tracking-widest text-[var(--color-ela)] mb-1 font-medium">ELA</p>
              <div className="flex flex-wrap gap-1">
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
              <p className="text-[9px] uppercase tracking-widest mb-1 font-medium" style={{ color: '#3a7d44' }}>Math</p>
              <div className="flex flex-wrap gap-1">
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
          </div>
        )}

        {/* Warnings */}
        {allWarnings.length > 0 && (
          <div className="px-4 pb-2">
            <WarningBanner warnings={allWarnings} />
          </div>
        )}

        {/* Generate button */}
        <div className="px-4 py-2 border-t border-[var(--color-border)]">
          <button
            onClick={onGenerate}
            disabled={!canGenerate}
            className={`w-full py-2 text-[12px] font-semibold uppercase tracking-wide transition-colors ${
              canGenerate
                ? 'bg-[var(--color-accent)] text-[var(--color-bg)] hover:opacity-90 cursor-pointer'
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
    </div>
  );
}
