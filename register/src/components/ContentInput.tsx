import { useMemo } from 'react';
import type { ContentType } from '../engine/types';

interface ContentInputProps {
  content: string;
  onChange: (content: string) => void;
  contentType: ContentType;
  onContentTypeChange: (type: ContentType) => void;
}

export default function ContentInput({
  content,
  onChange,
  contentType,
  onContentTypeChange,
}: ContentInputProps) {
  const wordCount = useMemo(() => {
    const trimmed = content.trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).length;
  }, [content]);

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-1 px-1 py-2">
        <TypeButton
          active={contentType === 'reading_passage'}
          onClick={() => onContentTypeChange('reading_passage')}
        >
          Reading Passage
        </TypeButton>
        <TypeButton
          active={contentType === 'word_problem'}
          onClick={() => onContentTypeChange('word_problem')}
        >
          Word Problem
        </TypeButton>
      </div>

      <div className="relative flex-1 min-h-0">
        <textarea
          value={content}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Paste your content here..."
          spellCheck={false}
          className="w-full h-full resize-none bg-transparent px-4 py-3 text-[14px] leading-relaxed text-[var(--color-text-primary)] placeholder:text-[var(--color-text-secondary)] placeholder:opacity-50 focus:outline-none font-[var(--font-sans)]"
        />
        <span className="absolute bottom-2 right-3 text-[11px] font-mono text-[var(--color-text-secondary)] select-none">
          {wordCount} {wordCount === 1 ? 'word' : 'words'}
        </span>
      </div>
    </div>
  );
}

function TypeButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1 text-[12px] font-medium transition-colors cursor-pointer ${
        active
          ? 'bg-[var(--color-text-primary)] text-[var(--color-bg)]'
          : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface)]'
      }`}
    >
      {children}
    </button>
  );
}
