# Riposte

Computational argument evaluator for debate, legal reasoning, and structured argumentation. Part of the [r-suite](https://synestheizure.net).

Riposte takes hierarchical argument trees and runs them through a Rust/WASM engine that computes grounded semantics (Dung's argumentation framework), identifies keystones, detects vulnerabilities, traces dependency chains, and flags dead nodes. It supports multiple debate formats, legal structures, and generic reasoning.

## What it does

- **Grounded semantics**: labels every node In, Out, or Undecided based on attack/support relations
- **Keystone detection**: brute-force removal simulation to find the single node whose removal causes maximum damage
- **Vulnerability analysis**: ranks nodes by impact score and affected-node count
- **Weak link identification**: surfaces connections where confidence or authority falls below threshold
- **Dependency chain tracing**: finds linear chains and chokepoints (nodes with sole supporters)
- **Dead node detection**: identifies nodes that contribute nothing to the argument structure
- **Paradigm evaluation**: checks argument against debate-specific evaluation frameworks (stock issues, policy, kritik, tabula rasa)
- **Argumentation scheme tagging**: Walton's top 10 schemes with critical question gap analysis
- **What-If mode**: ephemeral node removal to test argument resilience without modifying the case

## Domains

Seven built-in domain definitions, each with appropriate node types, role weights, and default scaffolds:

| Domain | Description |
|--------|-------------|
| LD Debate | Lincoln-Douglas value debate (value, criterion, contentions) |
| Policy Debate | Two-on-two CX (plan, advantages, disadvantages, topicality) |
| Public Forum | Accessible two-on-two (contentions, claims, warrants) |
| Moot Court | Appellate advocacy (IRAC: issue, rule, application, conclusion) |
| Mock Trial | Trial advocacy (theory of case, elements, testimony, exhibits) |
| Legal Brief | Written advocacy (questions presented, rule statements, arguments) |
| Generic | Minimal universal structure (claim, warrant, evidence, impact) |

Domains are extensible. Each node type has a role (Ultimate, Standard, Structural, Substantive, Evidentiary, Framing, Procedural) that determines its weight multiplier in the engine.

## Keyboard shortcuts

| Key | Action |
|-----|--------|
| `Enter` | New sibling node |
| `Tab` | Indent (make child of previous sibling) |
| `Shift+Tab` | Outdent (move to parent's level) |
| `Backspace` on empty | Delete node |
| `Ctrl+Shift+Up/Down` | Move node up/down among siblings |
| `Ctrl+Z` | Undo (50-item stack) |
| `Ctrl+Shift+Z` / `Ctrl+Y` | Redo |
| `Ctrl+1/2/3` | Switch view (outline, flow, graph) |
| `Ctrl+S` | Save |

## Slash commands

Type a slash command in the outliner to set the node type. Commands are domain-specific:

**LD**: `/value`, `/criterion`, `/contention`, `/claim`, `/warrant`, `/evidence`, `/impact`, `/framework`, `/definition`, `/observation`

**Policy**: `/plan`, `/advantage`, `/disadvantage`, `/counterplan`, `/inherency`, `/harms`, `/solvency`, `/significance`, `/uniqueness`, `/link`, `/ilink`, `/impact`, `/topicality`, `/framework`, `/evidence`

**Moot Court**: `/issue`, `/rule`, `/application`, `/conclusion`, `/standard`, `/precedent`, `/statute`, `/const`, `/policy`, `/standing`, `/jurisdiction`, `/amicus`

**Mock Trial**: `/theory`, `/coa`, `/element`, `/affdef`, `/defelement`, `/testimony`, `/exhibit`, `/stipulation`, `/instruction`, `/burden`, `/foundation`, `/objection`, `/verdict`

## Architecture

```
src/
  engine/
    store.ts       WASM wrapper + IndexedDB persistence + tree helpers
    types.ts       TypeScript types mirroring Rust engine structs
    domains.ts     Domain definitions (node types, roles, scaffolds)
    schemes.ts     Walton's argumentation schemes + gap analysis
    templateCase.ts  Sample LD Aff case
  components/
    Outliner.tsx   Hierarchical tree editor with keyboard navigation
    FlowView.tsx   Read-only card layout
    DependencyGraph.tsx  SVG tree visualization with zoom/pan
    NodeDetail.tsx  Property editor (type, body, source, confidence, authority, scheme)
    AnalysisPanel.tsx  Engine results display + gap analysis
    Sidebar.tsx    Case management, paradigm selection, domain picker
    WhatIfMode.tsx  Ephemeral removal simulation
    ExportImport.tsx  JSON/Markdown export, JSON import
    TuiShell.tsx   Theme system + cross-app navigation
  hooks/
    useHistory.ts  Undo/redo stack (50 items)
  wasm/
    flowthrough_engine.js      WASM bindings
    flowthrough_engine_bg.wasm  271KB compiled Rust engine
```

The Rust engine (in `crates/engine/`) uses petgraph for graph operations and serde for serialization. It implements grounded semantics via iterative fixed-point computation, keystone detection via brute-force removal simulation, and paradigm-specific evaluation constraints.

## Development

```bash
npm install
npm run dev      # dev server on localhost:5173
npm run build    # production build to dist/
```

Requires the WASM engine files in `src/wasm/`. These are pre-compiled from the Rust source in the Flowthrough crates directory.

## Stack

- React 19 + TypeScript + Vite 7
- Tailwind CSS v4
- Rust/WASM engine (petgraph, serde, wasm-bindgen)
- IndexedDB via idb-keyval (offline-first, no backend)

## License

Private. Part of the r-suite monorepo.
