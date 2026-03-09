type View = 'adapt' | 'history' | 'settings';

interface NavBarProps {
  view: View;
  onViewChange: (view: View) => void;
  backendStatus: { cli_available: boolean; status: string };
}

export default function NavBar({ view, onViewChange, backendStatus }: NavBarProps) {
  const tabs: { id: View; label: string }[] = [
    { id: 'adapt', label: 'Adapt' },
    { id: 'history', label: 'History' },
    { id: 'settings', label: 'Settings' },
  ];

  const statusColor =
    backendStatus.status === 'ok'
      ? backendStatus.cli_available
        ? 'bg-[var(--color-pine-cyan)]'
        : 'bg-[var(--color-rust-amber)]'
      : 'bg-[var(--color-error)]';

  const statusLabel =
    backendStatus.status === 'ok'
      ? backendStatus.cli_available
        ? 'CLI (Max)'
        : 'API Key'
      : backendStatus.status === 'checking'
        ? 'Connecting...'
        : 'Offline';

  return (
    <nav className="flex items-center h-10 px-4 border-b border-[var(--color-border)] bg-[var(--color-bg)] shrink-0">
      <div className="flex items-baseline gap-2 mr-8">
        <span className="text-[15px] font-bold tracking-tight text-[var(--color-accent)]">
          Register
        </span>
        <span className="text-[10px] uppercase tracking-widest text-[var(--color-text-secondary)]">
          Adaptive Content Engine
        </span>
      </div>

      <div className="flex gap-0">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => onViewChange(tab.id)}
            className={`px-4 h-10 text-[12px] font-medium tracking-wide uppercase transition-colors cursor-pointer border-b-2 ${
              view === tab.id
                ? 'text-[var(--color-text-primary)] border-[var(--color-accent)]'
                : 'text-[var(--color-text-secondary)] border-transparent hover:text-[var(--color-text-primary)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="ml-auto flex items-center gap-2">
        <span className={`w-1.5 h-1.5 ${statusColor}`} />
        <span className="text-[10px] uppercase tracking-wide text-[var(--color-text-secondary)]">
          {statusLabel}
        </span>
      </div>
    </nav>
  );
}
