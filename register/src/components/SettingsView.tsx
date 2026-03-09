import { useState, useEffect } from 'react';
import { getStoredApiKey, setStoredApiKey, clearStoredApiKey, clearCache } from '../engine/api';

interface SettingsViewProps {
  backendStatus: { cli_available: boolean; status: string };
}

export default function SettingsView({ backendStatus }: SettingsViewProps) {
  const [apiKey, setApiKey] = useState('');
  const [saved, setSaved] = useState(false);
  const hasKey = !!getStoredApiKey();

  useEffect(() => {
    const stored = getStoredApiKey();
    if (stored) setApiKey(stored);
  }, []);

  const handleSave = () => {
    if (apiKey.trim()) {
      setStoredApiKey(apiKey.trim());
    } else {
      clearStoredApiKey();
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  const handleClear = () => {
    clearStoredApiKey();
    setApiKey('');
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  return (
    <div className="max-w-lg mx-auto px-6 py-8">
      <h2 className="text-[15px] font-bold text-[var(--color-accent)] mb-6 uppercase tracking-wide">Settings</h2>

      <section className="mb-6">
        <h3 className="text-[11px] uppercase tracking-widest text-[var(--color-text-secondary)] mb-2">Connection</h3>
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] px-4 py-3">
          <div className="flex items-center gap-2 mb-2">
            <span className={`w-2 h-2 ${backendStatus.status === 'ok' ? 'bg-[var(--color-pine-cyan)]' : 'bg-[var(--color-error)]'}`} />
            <span className="text-[12px] text-[var(--color-text-primary)]">
              Backend: {backendStatus.status === 'ok' ? 'Connected' : 'Offline'}
            </span>
          </div>
          {backendStatus.status === 'ok' && (
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 ${backendStatus.cli_available ? 'bg-[var(--color-pine-cyan)]' : 'bg-[var(--color-rust-amber)]'}`} />
              <span className="text-[12px] text-[var(--color-text-primary)]">
                {backendStatus.cli_available ? 'Claude CLI available (Max billing)' : 'CLI not found (API key required)'}
              </span>
            </div>
          )}
          {backendStatus.status !== 'ok' && (
            <p className="text-[11px] text-[var(--color-text-secondary)] mt-1">
              Start the backend: python server/server.py
            </p>
          )}
        </div>
      </section>

      <section className="mb-6">
        <h3 className="text-[11px] uppercase tracking-widest text-[var(--color-text-secondary)] mb-2">API Key</h3>
        <p className="text-[11px] text-[var(--color-text-secondary)] mb-2">
          {backendStatus.cli_available
            ? 'Optional. CLI route is active (free via Max). API key is only needed if you want to use the SDK route instead.'
            : 'Required. Enter your Anthropic API key to use Register. Stored in browser localStorage only.'}
        </p>
        <div className="flex gap-2">
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="sk-ant-..."
            className="flex-1 px-3 py-1.5 text-[12px] bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-secondary)] placeholder:opacity-40 focus:outline-none focus:border-[var(--color-accent)]"
          />
          <button
            onClick={handleSave}
            className="px-3 py-1.5 text-[11px] font-medium bg-[var(--color-accent)] text-[var(--color-bg)] cursor-pointer hover:opacity-90"
          >
            {saved ? 'Saved' : 'Save'}
          </button>
          {hasKey && (
            <button
              onClick={handleClear}
              className="px-3 py-1.5 text-[11px] border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-error)] hover:border-[var(--color-error)] cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </section>

      <section className="mb-6">
        <h3 className="text-[11px] uppercase tracking-widest text-[var(--color-text-secondary)] mb-2">Cache</h3>
        <button
          onClick={clearCache}
          className="px-3 py-1.5 text-[11px] border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:border-[var(--color-border-active)] cursor-pointer"
        >
          Clear session cache
        </button>
      </section>

      <section>
        <h3 className="text-[11px] uppercase tracking-widest text-[var(--color-text-secondary)] mb-2">About</h3>
        <div className="text-[11px] text-[var(--color-text-secondary)] space-y-1">
          <p>Register v2.0 — Adaptive Content Engine</p>
          <p>Model: claude-sonnet-4-6</p>
          <p>14 ELA skills, 6 math skills, WIDA/ELL support</p>
        </div>
      </section>
    </div>
  );
}
