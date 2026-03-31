import { useState, useEffect, useRef, useCallback } from 'react';
import type { ThemeName } from '../engine/types';
import { THEMES } from '../engine/types';

interface TuiShellProps {
  project: string | null;
  mode: string | null;
  tension: number | null;
  connected: boolean;
  theme: ThemeName;
  onThemeChange: (theme: ThemeName) => void;
  onCommand: (cmd: string) => void;
}

export default function TuiShell({
  project,
  mode,
  tension,
  connected,
  theme,
  onThemeChange,
  onCommand,
}: TuiShellProps) {
  const [cliOpen, setCliOpen] = useState(false);
  const [cliValue, setCliValue] = useState('');
  const [themePicker, setThemePicker] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const cliRef = useRef<HTMLInputElement>(null);

  // Global keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput =
        target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;

      if (e.key === ':' && !isInput && !cliOpen) {
        e.preventDefault();
        setCliOpen(true);
        setCliValue('');
      }
      if (e.key === '?' && !isInput && !cliOpen) {
        e.preventDefault();
        setHelpOpen((v) => !v);
      }
      if (e.key === 't' && !isInput && !cliOpen) {
        e.preventDefault();
        setThemePicker((v) => !v);
      }
      if (e.key === 'Escape') {
        setCliOpen(false);
        setThemePicker(false);
        setHelpOpen(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [cliOpen]);

  // Focus CLI input when opened
  useEffect(() => {
    if (cliOpen && cliRef.current) {
      cliRef.current.focus();
    }
  }, [cliOpen]);

  const handleCliSubmit = useCallback(() => {
    const cmd = cliValue.trim();
    if (cmd) {
      onCommand(cmd);
    }
    setCliOpen(false);
    setCliValue('');
  }, [cliValue, onCommand]);

  const handleCliKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleCliSubmit();
      }
      if (e.key === 'Escape') {
        setCliOpen(false);
      }
    },
    [handleCliSubmit],
  );

  return (
    <>
      {/* Help overlay */}
      {helpOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center"
          onClick={() => setHelpOpen(false)}
        >
          <div
            className="absolute inset-0"
            style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
          />
          <div
            className="relative z-10 rounded border px-6 py-5 max-w-md"
            style={{
              backgroundColor: 'var(--t-bg)',
              borderColor: 'var(--t-border)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-sm font-semibold mb-3" style={{ color: 'var(--t-bright)' }}>
              Keyboard Shortcuts
            </div>
            <div className="space-y-1.5 text-xs" style={{ color: 'var(--t-text)' }}>
              {[
                [':', 'Open command line'],
                ['?', 'Toggle this help'],
                ['t', 'Toggle theme picker'],
                ['Tab', 'Cycle focus'],
                ['Ctrl+Enter', 'Submit task'],
                ['Esc', 'Close overlay / cancel'],
              ].map(([key, desc]) => (
                <div key={key} className="flex items-center gap-3">
                  <span
                    className="inline-block w-20 text-right px-1.5 py-0.5 rounded text-[10px] font-medium"
                    style={{ backgroundColor: 'var(--t-border)', color: 'var(--t-cyan)' }}
                  >
                    {key}
                  </span>
                  <span style={{ color: 'var(--t-dim)' }}>{desc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Theme picker */}
      {themePicker && (
        <div
          className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 flex gap-1 rounded border px-2 py-1.5"
          style={{
            backgroundColor: 'var(--t-bg)',
            borderColor: 'var(--t-border)',
          }}
        >
          {THEMES.map((t) => (
            <button
              key={t}
              onClick={() => {
                onThemeChange(t);
                setThemePicker(false);
              }}
              className="px-2 py-1 text-[10px] rounded cursor-pointer border-none capitalize"
              style={{
                backgroundColor: t === theme ? 'var(--t-cyan)' : 'var(--t-bg2)',
                color: t === theme ? 'var(--t-bg)' : 'var(--t-text)',
              }}
            >
              {t}
            </button>
          ))}
        </div>
      )}

      {/* Status bar */}
      <div
        className="flex items-center gap-3 px-4 py-1.5 text-[10px] shrink-0"
        style={{
          backgroundColor: 'var(--t-bg2)',
          borderTop: '1px solid var(--t-border)',
          color: 'var(--t-dim)',
        }}
      >
        {/* Connection indicator */}
        <span className="flex items-center gap-1">
          <span
            className="inline-block w-1.5 h-1.5 rounded-full"
            style={{
              backgroundColor: connected ? 'var(--t-green)' : 'var(--t-blood)',
            }}
          />
          {connected ? 'connected' : 'disconnected'}
        </span>

        {/* Project */}
        {project && (
          <span style={{ color: 'var(--t-text)' }}>
            {project}
          </span>
        )}

        {/* Mode */}
        {mode && (
          <span>
            mode: <span style={{ color: 'var(--t-cyan)' }}>{mode}</span>
          </span>
        )}

        {/* Tension */}
        {tension !== null && (
          <span>
            tension:{' '}
            <span
              style={{
                color: tension > 0.7 ? 'var(--t-blood)' : tension > 0.4 ? 'var(--t-amber)' : 'var(--t-dim)',
              }}
            >
              {tension.toFixed(2)}
            </span>
          </span>
        )}

        <span className="flex-1" />

        {/* CLI area or hints */}
        {cliOpen ? (
          <span className="flex items-center gap-1">
            <span style={{ color: 'var(--t-cyan)' }}>:</span>
            <input
              ref={cliRef}
              value={cliValue}
              onChange={(e) => setCliValue(e.target.value)}
              onKeyDown={handleCliKeyDown}
              onBlur={() => setCliOpen(false)}
              className="bg-transparent border-none text-[10px] w-40 p-0"
              style={{
                color: 'var(--t-text)',
                fontFamily: 'var(--font-mono)',
                outline: 'none',
              }}
            />
          </span>
        ) : (
          <span className="flex items-center gap-2">
            <span>
              <span style={{ color: 'var(--t-cyan)' }}>:</span> cmd
            </span>
            <span>
              <span style={{ color: 'var(--t-cyan)' }}>?</span> keys
            </span>
            <span>
              <span style={{ color: 'var(--t-cyan)' }}>t</span> theme
            </span>
          </span>
        )}
      </div>
    </>
  );
}
