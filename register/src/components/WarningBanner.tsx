interface WarningBannerProps {
  warnings: string[];
}

export default function WarningBanner({ warnings }: WarningBannerProps) {
  if (warnings.length === 0) return null;

  return (
    <div className="px-3 py-2 bg-[var(--color-warning)]/10 border border-[var(--color-warning)]/25">
      {warnings.map((w, i) => (
        <p key={i} className="text-[11px] leading-snug text-[var(--color-rust-amber)]">
          {w}
        </p>
      ))}
    </div>
  );
}
