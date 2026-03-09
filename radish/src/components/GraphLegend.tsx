import type { LanguageFamily } from "../engine/types";
import { FAMILY_COLORS } from "../engine/types";

const FONT = "Inter, system-ui, sans-serif";

const EDGE_TYPES: { label: string; dash: string }[] = [
  { label: "Inherited / Derived", dash: "" },
  { label: "Borrowed", dash: "8 4" },
  { label: "Cognate / Affix sibling", dash: "2 4" },
];

export interface GraphLegendProps {
  families: LanguageFamily[];
}

export function GraphLegend({ families }: GraphLegendProps) {
  if (families.length === 0) return null;

  return (
    <div
      className="absolute bottom-3 right-3 z-10"
      style={{
        background: "rgba(250, 246, 240, 0.92)",
        border: "1px solid rgba(0,0,0,0.08)",
        borderRadius: 8,
        padding: "10px 14px",
        fontFamily: FONT,
        fontSize: 11,
        color: "var(--color-fg-dim)",
        backdropFilter: "blur(6px)",
        maxWidth: 180,
      }}
    >
      <div style={{ fontWeight: 600, marginBottom: 6, fontSize: 12 }}>
        Language families
      </div>
      {families.map((f) => (
        <div key={f} className="flex items-center gap-2 mb-1">
          <span
            style={{
              display: "inline-block",
              width: 12,
              height: 12,
              borderRadius: 3,
              background: FAMILY_COLORS[f],
              flexShrink: 0,
            }}
          />
          <span>{f}</span>
        </div>
      ))}

      <div
        style={{
          fontWeight: 600,
          marginTop: 8,
          marginBottom: 4,
          fontSize: 12,
        }}
      >
        Relationship types
      </div>
      {EDGE_TYPES.map((et) => (
        <div key={et.label} className="flex items-center gap-2 mb-1">
          <svg width={20} height={8} style={{ flexShrink: 0 }}>
            <line
              x1={0}
              y1={4}
              x2={20}
              y2={4}
              stroke="var(--color-fg-dim)"
              strokeWidth={1.5}
              strokeDasharray={et.dash || undefined}
            />
          </svg>
          <span>{et.label}</span>
        </div>
      ))}
    </div>
  );
}
