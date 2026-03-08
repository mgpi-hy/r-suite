interface WarningBannerProps {
  warnings: string[];
}

export default function WarningBanner({ warnings }: WarningBannerProps) {
  if (warnings.length === 0) return null;

  return (
    <div className="px-3 py-2 bg-[var(--color-amber-semantic)]/10 border border-[var(--color-amber-semantic)]/25">
      {warnings.map((w, i) => (
        <p key={i} className="text-[12px] leading-snug text-[var(--color-amber-semantic)]">
          {w}
        </p>
      ))}
    </div>
  );
}
