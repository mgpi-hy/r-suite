import { useState, useCallback, useRef, useEffect } from 'react';

interface TaskInputProps {
  onSubmit: (task: string) => void;
  disabled: boolean;
  onCancel: () => void;
}

export default function TaskInput({ onSubmit, disabled, onCancel }: TaskInputProps) {
  const [value, setValue] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const handleSubmit = useCallback(() => {
    const trimmed = value.trim();
    if (!trimmed || disabled) return;
    onSubmit(trimmed);
    setValue('');
  }, [value, disabled, onSubmit]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        handleSubmit();
      }
      if (e.key === 'Escape' && disabled) {
        onCancel();
      }
    },
    [handleSubmit, disabled, onCancel],
  );

  // Auto-resize textarea
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 120) + 'px';
  }, [value]);

  return (
    <div
      className="flex items-end gap-2 px-4 py-3"
      style={{ borderBottom: '1px solid var(--t-border)' }}
    >
      <textarea
        ref={inputRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={disabled ? 'Running...' : 'Describe your task...'}
        disabled={disabled}
        rows={1}
        className="flex-1 resize-none px-3 py-2 text-sm rounded"
        style={{
          backgroundColor: 'var(--t-bg2)',
          color: 'var(--t-text)',
          border: '1px solid var(--t-border)',
          fontFamily: 'var(--font-mono)',
          opacity: disabled ? 0.5 : 1,
        }}
      />
      {disabled ? (
        <button
          onClick={onCancel}
          className="px-4 py-2 text-xs font-semibold rounded cursor-pointer whitespace-nowrap"
          style={{
            backgroundColor: 'var(--t-blood)',
            color: 'var(--t-bright)',
            border: 'none',
          }}
        >
          Cancel
        </button>
      ) : (
        <button
          onClick={handleSubmit}
          disabled={!value.trim()}
          className="px-4 py-2 text-xs font-semibold rounded cursor-pointer whitespace-nowrap"
          style={{
            backgroundColor: value.trim() ? 'var(--t-cyan)' : 'var(--t-border)',
            color: value.trim() ? 'var(--t-bg)' : 'var(--t-dim)',
            border: 'none',
            cursor: value.trim() ? 'pointer' : 'default',
          }}
        >
          Execute
        </button>
      )}
    </div>
  );
}
