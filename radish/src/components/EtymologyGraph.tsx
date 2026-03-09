import { useState, useCallback, useRef } from "react";
import type { GraphNode, GraphEdge, LanguageFamily } from "../engine/types";
import { FAMILY_COLORS, FAMILY_COLORS_LIGHT } from "../engine/types";

function familyColor(family: LanguageFamily): string {
  return FAMILY_COLORS[family] ?? FAMILY_COLORS.Other;
}

function familyBg(family: LanguageFamily): string {
  return FAMILY_COLORS_LIGHT[family] ?? FAMILY_COLORS_LIGHT.Other;
}

// ---------- props ----------

export interface EtymologyGraphProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  centerWord: string;
  chainNodeIds?: string[];
  onNodeClick: (id: string) => void;
  onNodeDoubleClick: (id: string) => void;
  onNodeFocus?: (lemma: string, langCode: string) => void;
}

// ---------- single node ----------

function TreeNode({
  node,
  isCenter,
  onMouseEnter,
  onMouseLeave,
  onClick,
}: {
  node: GraphNode;
  isCenter: boolean;
  onMouseEnter: (e: React.MouseEvent, node: GraphNode) => void;
  onMouseLeave: () => void;
  onClick: () => void;
}) {
  const accent = familyColor(node.language.family);

  return (
    <button
      onClick={onClick}
      onMouseEnter={(e) => onMouseEnter(e, node)}
      onMouseLeave={onMouseLeave}
      className="relative flex flex-col items-start border cursor-pointer
        hover:shadow-md hover:scale-[1.04] active:scale-[0.97] transition-all shrink-0"
      style={{
        borderColor: isCenter ? accent : "var(--color-border)",
        background: isCenter ? familyBg(node.language.family) : "var(--color-bg-secondary)",
        padding: "6px 12px 6px 14px",
        borderLeft: `4px solid ${accent}`,
        borderWidth: isCenter ? "2px 2px 2px 4px" : "1px 1px 1px 4px",
      }}
    >
      <span
        className="font-semibold leading-tight whitespace-nowrap"
        style={{ fontSize: isCenter ? 15 : 13, color: "var(--color-fg-bright)" }}
      >
        {node.lemma}
      </span>
      <span
        className="leading-tight whitespace-nowrap"
        style={{ fontSize: 10, color: "var(--color-fg-dim)" }}
      >
        {node.language.name}
      </span>
    </button>
  );
}

// ---------- arrow ----------

function Arrow({ color = "var(--color-border)" }: { color?: string }) {
  return (
    <svg width={24} height={14} viewBox="0 0 24 14" className="shrink-0 mx-0.5">
      <line x1={0} y1={7} x2={18} y2={7} stroke={color} strokeWidth={1.5} />
      <polygon points="16,3 24,7 16,11" fill={color} />
    </svg>
  );
}

// ---------- main component ----------

export function EtymologyGraph({
  nodes,
  edges,
  centerWord,
  chainNodeIds = [],
  onNodeFocus,
}: EtymologyGraphProps) {
  const [tooltip, setTooltip] = useState<{
    node: GraphNode;
    x: number;
    y: number;
  } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const empty = nodes.length === 0;
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const centerNode = nodes.find((n) => n.lemma === centerWord);
  const centerNodeId = centerNode?.id;

  // Build chain: ancestors → center word → descendants
  // chainNodeIds contains ancestors first, then descendants (center word is implicit between them)
  // We need to insert the center word at the right position
  const chainNodes: GraphNode[] = [];
  let centerInserted = false;
  for (const id of chainNodeIds) {
    const n = nodeMap.get(id);
    if (!n) continue;
    // If this node is a descendant (comes after center in the chain),
    // insert center word first
    if (!centerInserted && centerNode) {
      // Check if this node has an edge FROM the center word (it's a descendant)
      const isDescendant = edges.some(
        e => e.source === centerNodeId && e.target === id
      );
      if (isDescendant) {
        chainNodes.push(centerNode);
        centerInserted = true;
      }
    }
    chainNodes.push(n);
  }
  // If center wasn't inserted yet, add it at the end
  if (!centerInserted && centerNode && !chainNodeIds.includes(centerNode.id)) {
    chainNodes.push(centerNode);
  }

  // Non-chain nodes grouped by relationship
  const chainIdSet = new Set(chainNodes.map((n) => n.id));
  const cognates: GraphNode[] = [];
  const descendants: GraphNode[] = [];
  const compounds: GraphNode[] = [];

  for (const n of nodes) {
    if (chainIdSet.has(n.id)) continue;
    switch (n.relationship) {
      case "cognate":
      case "doublet":
        cognates.push(n);
        break;
      case "derived":
        descendants.push(n);
        break;
      case "compound":
      case "affix_sibling":
        compounds.push(n);
        break;
      default:
        descendants.push(n);
        break;
    }
  }

  const handleClick = useCallback(
    (node: GraphNode) => {
      if (!onNodeFocus) return;
      const parts = node.id.split(":");
      const langCode = parts[0] ?? "";
      const lemma = parts.slice(1).join(":");
      onNodeFocus(lemma, langCode);
    },
    [onNodeFocus],
  );

  const handleMouseEnter = useCallback(
    (e: React.MouseEvent, node: GraphNode) => {
      const container = containerRef.current;
      if (!container) return;
      const cr = container.getBoundingClientRect();
      const el = e.currentTarget as HTMLElement;
      const rect = el.getBoundingClientRect();
      // Position relative to the scroll container
      setTooltip({
        node,
        x: rect.left - cr.left + container.scrollLeft + rect.width / 2,
        y: rect.top - cr.top + container.scrollTop - 6,
      });
    },
    [],
  );

  const handleMouseLeave = useCallback(() => setTooltip(null), []);

  const families = [...new Set(nodes.map((n) => n.language.family))];

  if (empty) {
    return (
      <div className="w-full h-full flex items-center justify-center" style={{ background: "var(--color-bg)" }}>
        <p className="text-[var(--color-fg-dim)] text-sm">Search for a word to see its etymology graph.</p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full flex flex-col justify-center overflow-auto"
      style={{ background: "var(--color-bg)" }}
    >
      <div className="px-5 py-4 space-y-4">
        {/* Main etymology chain, centered */}
        <div>
          <div className="text-[10px] uppercase tracking-wider text-[var(--color-fg-dim)] font-medium mb-2">
            Etymology chain
          </div>
          <div className="flex items-center justify-center flex-wrap gap-y-2">
            {chainNodes.map((node, i) => (
              <div key={node.id} className="flex items-center">
                {i > 0 && <Arrow color={familyColor(node.language.family)} />}
                <TreeNode
                  node={node}
                  isCenter={node.id === centerNodeId}
                  onMouseEnter={handleMouseEnter}
                  onMouseLeave={handleMouseLeave}
                  onClick={() => handleClick(node)}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Descendants / Derived */}
        {descendants.length > 0 && (
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[var(--color-fg-dim)] font-medium mb-2">
              Derived / Descendants
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {descendants.map((node) => (
                <TreeNode
                  key={node.id}
                  node={node}
                  isCenter={false}
                  onMouseEnter={handleMouseEnter}
                  onMouseLeave={handleMouseLeave}
                  onClick={() => handleClick(node)}
                />
              ))}
            </div>
          </div>
        )}

        {/* Cognates */}
        {cognates.length > 0 && (
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[var(--color-fg-dim)] font-medium mb-2">
              Cognates
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {cognates.map((node) => (
                <TreeNode
                  key={node.id}
                  node={node}
                  isCenter={false}
                  onMouseEnter={handleMouseEnter}
                  onMouseLeave={handleMouseLeave}
                  onClick={() => handleClick(node)}
                />
              ))}
            </div>
          </div>
        )}

        {/* Compounds */}
        {compounds.length > 0 && (
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[var(--color-fg-dim)] font-medium mb-2">
              Compounds / Affixes
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {compounds.map((node) => (
                <TreeNode
                  key={node.id}
                  node={node}
                  isCenter={false}
                  onMouseEnter={handleMouseEnter}
                  onMouseLeave={handleMouseLeave}
                  onClick={() => handleClick(node)}
                />
              ))}
            </div>
          </div>
        )}

        {/* Legend */}
        <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px] text-[var(--color-fg-dim)]">
          {families.map((f) => (
            <div key={f} className="flex items-center gap-1.5">
              <span
                className="inline-block w-2.5 h-2.5"
                style={{ background: FAMILY_COLORS[f] }}
              />
              {f}
            </div>
          ))}
        </div>
      </div>

      {/* Tooltip */}
      {tooltip && (
        <div
          className="absolute pointer-events-none z-30"
          style={{
            left: tooltip.x,
            top: tooltip.y,
            transform: "translate(-50%, -100%)",
            background: "var(--color-bg-secondary)",
            color: "var(--color-fg-bright)",
            border: "1px solid var(--color-border)",
            fontSize: 12,
            padding: "6px 10px",
            borderRadius: 0,
            maxWidth: 260,
            lineHeight: 1.4,
            boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
          }}
        >
          <div style={{ fontWeight: 600 }}>{tooltip.node.lemma}</div>
          <div style={{ opacity: 0.6, fontSize: 10 }}>{tooltip.node.language.name}</div>
          {tooltip.node.gloss && (
            <div style={{ opacity: 0.85, marginTop: 2 }}>{tooltip.node.gloss}</div>
          )}
          <div style={{ opacity: 0.4, fontSize: 10, marginTop: 3 }}>Click to explore</div>
        </div>
      )}
    </div>
  );
}
