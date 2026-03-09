export default function Header() {
  return (
    <header className="flex items-center justify-between px-5 py-3 border-b border-[var(--color-border)] shrink-0">
      <div className="flex items-center gap-3">
        <h1 className="text-[15px] font-semibold tracking-tight">Rhetor</h1>
        <span className="text-[11px] text-[var(--color-text-secondary)] uppercase tracking-wide">
          Structural Persuasion Analysis
        </span>
      </div>
      <div className="text-[11px] text-[var(--color-text-secondary)] font-mono">
        r-suite
      </div>
    </header>
  );
}
