import { useState, useCallback, useEffect, useRef } from 'react';
import type { Sensitivity } from '../engine/types.ts';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onAnalyze: () => void;
  onClear: () => void;
  onLoadExample: () => void;
  onSetSensitivity: (s: Sensitivity) => void;
}

interface Command {
  label: string;
  action: () => void;
  shortcut?: string;
}

export default function CommandPalette({
  isOpen,
  onClose,
  onAnalyze,
  onClear,
  onLoadExample,
  onSetSensitivity,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const commands: Command[] = [
    { label: 'Analyze', action: () => { onAnalyze(); onClose(); }, shortcut: 'Ctrl+Enter' },
    { label: 'Clear', action: () => { onClear(); onClose(); } },
    { label: 'Load example', action: () => { onLoadExample(); onClose(); } },
    { label: 'Set sensitivity: Low', action: () => { onSetSensitivity('low'); onClose(); }, shortcut: 'L' },
    { label: 'Set sensitivity: Medium', action: () => { onSetSensitivity('medium'); onClose(); }, shortcut: 'M' },
    { label: 'Set sensitivity: High', action: () => { onSetSensitivity('high'); onClose(); }, shortcut: 'H' },
  ];

  const filtered = query
    ? commands.filter(c => c.label.toLowerCase().includes(query.toLowerCase()))
    : commands;

  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [isOpen]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(i => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(i => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && filtered[selectedIndex]) {
      filtered[selectedIndex].action();
    }
  }, [filtered, selectedIndex, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[20vh]">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/20" onClick={onClose} />

      {/* Palette */}
      <div className="relative w-[400px] bg-[var(--color-bg)] rounded-lg shadow-lg border border-[var(--color-border)] overflow-hidden">
        <input
          ref={inputRef}
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type a command..."
          className="w-full px-4 py-3 text-[14px] bg-transparent outline-none border-b border-[var(--color-border)]"
        />
        <div className="max-h-[240px] overflow-y-auto py-1">
          {filtered.map((cmd, i) => (
            <button
              key={cmd.label}
              onClick={cmd.action}
              className={`w-full flex items-center justify-between px-4 py-2 text-[13px] cursor-pointer transition-colors ${
                i === selectedIndex ? 'bg-[var(--color-surface)]' : ''
              }`}
            >
              <span>{cmd.label}</span>
              {cmd.shortcut && (
                <span className="text-[11px] text-[var(--color-text-secondary)] font-mono">
                  {cmd.shortcut}
                </span>
              )}
            </button>
          ))}
          {filtered.length === 0 && (
            <div className="px-4 py-3 text-[12px] text-[var(--color-text-secondary)]">
              No matching commands
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
