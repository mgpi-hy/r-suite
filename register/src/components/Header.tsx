export default function Header() {
  return (
    <header className="flex items-baseline gap-3 px-5 py-3 border-b border-[var(--color-border)]">
      <h1 className="text-[15px] font-semibold tracking-tight text-[var(--color-text-primary)]">
        Register
      </h1>
      <span className="text-[11px] text-[var(--color-text-secondary)] tracking-wide uppercase">
        Adaptive Content Tool
      </span>
    </header>
  );
}
