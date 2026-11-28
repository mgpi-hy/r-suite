# Riposte Implementation Plan

> **Status, 2026-11-27.** Phases A through H are wired and working: what-if, slash menu, attacks, round tracking (speeches now hold arguments and feed the engine), blocks, custom paradigms, Claude features, exports. Beyond this plan: the terminal-style outline, the verdict line, the logic check (Zenith's world-model-trajectories + Z3, conflicts become attacks) and analysis receipts. The bridge now maps domain node types to engine types, converts the engine's Map labeling, and guarantees UUID ids; before this, the outline showed every node as Undecided and slash-typed nodes broke the analysis. The engine source itself is not in this repo, only the compiled WASM.

Ordered by dependency chain and impact. Each phase is independently deployable.

---

## Phase A: Fix What's Broken (1 session)

These are features that exist but aren't wired up. No new code, just connections.

### A1. What-If Mode Visual Integration

**Problem:** `ghostClasses()` exists in WhatIfMode.tsx but no component calls it. No UI to remove nodes.

**Fix:**
1. Add a "remove" button (small `[x]` icon) to OutlinerRow, FlowView cards, and DependencyGraph nodes, visible only when What-If mode is active
2. On click, call `whatIf.removeNode(id)`
3. Apply `ghostClasses(node.id, whatIf.removedNodeIds, whatIf.isWhatIfActive)` to each node's container in all three views
4. Pass `whatIf` state down from App.tsx to Outliner, FlowView, DependencyGraph

**Props change:** All three view components get `whatIfState` prop (or just `removedNodeIds: Set<string>` + `isWhatIfActive: boolean` + `onRemoveNode: (id: string) => void`).

**Wire:** AnalysisPanel's "Simulate Removal" button should also call `whatIf.removeNode()` instead of the current `handleSimulate()` which does a one-shot engine call.

### A2. Paradigm Persistence

**Problem:** Paradigm resets on reload. Should save to case metadata.

**Fix:**
1. Add `paradigm?: string` to `CaseMetadata` type
2. On paradigm change, update `currentCase.meta.paradigm`
3. On case load, read `meta.paradigm` and call `setParadigmById()`
4. Fall back to domain's first paradigm if not set

### A3. Impact Weights UI

**Problem:** `ImpactWeights` (magnitude, probability, timeframe, reversibility) exists in types but NodeDetail never sets them.

**Fix:**
1. Add 4 sliders (1-5 scale) to NodeDetail, visible only for Ultimate-role nodes
2. On change, update `node.impact_weights`
3. Engine already reads magnitude for keystone scoring

### A4. Gap Analysis Already Done

Gap analysis was wired up in the previous session (AnalysisPanel now shows scheme gaps). Verify it works, no further action needed.

---

## Phase B: Outliner Power Features (1 session)

### B1. Slash Command Autocomplete

**Current:** Slash commands trigger on exact match only. User types `/claim` and it silently converts.

**Fix:**
1. When input starts with `/`, show a dropdown of matching commands filtered by typed prefix
2. Dropdown positioned below the input, shows `command | label | description`
3. Arrow keys to navigate, Enter to select, Esc to dismiss
4. Use `getSlashCommands(domain)` as the source
5. On selection: set node_type, clear label, focus stays on input

**Component:** New `SlashCommandMenu` component, rendered inside OutlinerRow when input starts with `/`.

### B2. Max Nesting Enforcement

**Spec:** 6 levels max.

**Fix:** In Outliner's Tab handler, check `depth >= 5` (0-indexed) before allowing indent. Show no feedback needed; just don't indent.

### B3. Multiline Paste

**Fix:**
1. Add `onPaste` handler to OutlinerRow input
2. If pasted text contains newlines, split by `\n`
3. First line becomes current node's label
4. Each subsequent non-empty line creates a new sibling node below
5. Use `replaceSiblings()` to insert the batch

### B4. Empty Node Auto-Delete on Blur

**Fix:**
1. Add `onBlur` handler to OutlinerRow input
2. If `node.label === ''` and `node.children.length === 0` and `node.body === null`, delete the node
3. Debounce slightly (100ms) to avoid race with click-to-select

---

## Phase C: Attack Relations & Rebuttal Layer (2 sessions)

This is the biggest missing piece. The engine has full attack support (Rebuttal, Undercut, Turn, Kritik, Outweighs) but it's dormant because the frontend only sends Support edges via `load_hierarchical()`.

### C1. Attack Relation Data Model

**Problem:** `load_hierarchical()` auto-creates Support relations from child-to-parent. There's no way to create attack relations from the frontend.

**Two approaches:**

**Option 1 (Simpler, recommended): Metadata-based attacks**
- Store attack metadata on nodes: `metadata.attacks = targetNodeId`, `metadata.attack_type = 'rebuttal'`
- Before calling `loadTree()`, post-process the tree: extract attack metadata, build a flat `CaseDocument` with explicit `Relation` objects, call `engine.load()` instead of `engine.load_hierarchical()`
- This uses the existing `load()` API that's currently unused

**Option 2 (Heavier): Separate attack relation store**
- Add `attacks: AttackRelation[]` to the `Case` type
- Maintain separately from the tree
- More flexible but more code

**Recommendation:** Option 1. Minimal data model change, uses existing engine API.

**Implementation:**
1. Add `buildFlatDocument(nodes: HierarchicalNode[]): { nodes: ArgumentNode[], relations: Relation[] }` to store.ts
2. Walk the tree, create Support relations (same as engine does internally)
3. Scan all nodes for `metadata.attacks` and `metadata.attack_type`, create corresponding Relation objects
4. Call `engine.load(JSON.stringify(doc))` instead of `engine.load_hierarchical()`
5. This activates the engine's full attack semantics

### C2. Attack Creation UI

**In Outliner:**
1. Select a node, right-click or press `r` to enter "rebuttal mode"
2. Click another node to create an attack relation (sets `metadata.attacks = targetId`)
3. Visual: dashed red line in graph view, red border indicator in outline

**In NodeDetail:**
1. New "Attacks" section showing which node this attacks
2. Dropdown to pick attack type (Rebuttal, Undercut, Turn, Kritik, Outweighs)
3. "Clear attack" button

**In DependencyGraph:**
1. Attack edges rendered as dashed red/orange lines (vs solid cyan for support)
2. Arrow direction: attacker -> target
3. Edge label showing attack type

### C3. Grounded Semantics Activation

Once attacks flow to the engine via `load()`:
- Nodes will get labeled Out if attacked by an In node
- Undecided states appear if there are cycles
- The full Dung fixed-point computation activates
- All existing UI (status borders, dead nodes, etc.) immediately works because it reads `labeling`

---

## Phase D: Round & Speech Tracking (1-2 sessions)

### D1. Speech Data Model

Add to `Case`:
```typescript
interface Case {
  meta: CaseMetadata
  nodes: HierarchicalNode[]       // "my case" (aff or neg)
  speeches?: SpeechEntry[]        // round tracking
}

interface SpeechEntry {
  id: string
  speech: string                  // 'AC1', 'NC1', 'AR1', etc.
  side: string
  nodes: HierarchicalNode[]       // opponent's arguments (entered by user)
  attacks: AttackRef[]            // cross-speech attacks
  timestamp: string
}

interface AttackRef {
  sourceNodeId: string            // node in this speech
  targetNodeId: string            // node in another speech
  attackType: string
}
```

### D2. Multi-Column Flow View

New view mode (or FlowView extension):
- Each column = one speech
- Cards flow left-to-right chronologically
- Attack lines drawn between columns
- Dropped arguments highlighted (no response in subsequent speech)

### D3. Drop Tracking

**Algorithm:**
1. After entering opponent's speech, scan your previous speech's nodes
2. Any node not attacked by opponent's speech = "dropped"
3. Display dropped nodes with a green highlight and "DROPPED" badge
4. Dropped nodes get a strength bonus in evaluation (uncontested = stronger)

### D4. Round Replay

Timeline slider at top of flow view:
- Slide to see case state after each speech
- Shows progressive attack accumulation
- "Play" button auto-advances

---

## Phase E: Block Library (1 session)

### E1. Block Data Model

```typescript
interface Block {
  id: string
  name: string
  domain: string
  category: string              // 'topicality', 'disad', 'framework', etc.
  tags: string[]
  nodes: HierarchicalNode[]     // reusable subtree
  createdAt: string
}
```

Store in IndexedDB with `block:` prefix (same pattern as cases).

### E2. Block Browser UI

New panel (or sidebar tab):
- Search/filter by domain, category, tags
- Preview block structure
- "Insert" button adds block as children of selected node (or as new root siblings)
- "Save as Block" button in NodeDetail to save selected subtree

### E3. Premade Blocks

Ship 10-15 starter blocks per domain:
- LD: Util framework, Deontology framework, Social Contract, common topicality shells
- Policy: Politics DA template, Spending DA, Federalism DA, generic CP structure
- Moot Court: IRAC template, strict scrutiny analysis, rational basis
- Mock Trial: Element checklist, foundation requirements, hearsay exceptions

---

## Phase F: Custom Paradigm Editor (1 session)

### F1. Paradigm Editor UI

New modal (or sidebar panel):
- Name, description
- Required roles checkboxes
- Required types multi-select (filtered by current domain)
- Structural constraints builder (simple: "Type A must support Type B")
- Weakness threshold slider
- Weighing priority drag-and-drop (Magnitude, Probability, Timeframe, Reversibility)
- Standard-first toggle

### F2. Custom Paradigm Persistence

- Save to IndexedDB with `paradigm:` prefix
- Wire to `engine.set_paradigm(JSON.stringify(custom))` (currently unused API)
- Add to paradigm selector dropdown alongside presets

---

## Phase G: LLM Integration (2 sessions)

### G1. Architecture Decision

**For Jess's usage:** Route through Claude Code / Python SDK. No API key in browser.

**For public downloads:** Blank API key field in settings. User provides their own key. Direct `fetch()` to Anthropic API from browser (CORS allowed on Anthropic's API for client-side calls).

**Implementation:**
1. Add Settings modal with API key field (stored in localStorage, never in git)
2. Create `src/engine/llm.ts` with:
   - `extractArguments(text: string, domain: string): Promise<HierarchicalNode[]>` (paste document -> node tree)
   - `suggestGaps(nodes: HierarchicalNode[], scheme: string): Promise<string[]>` (gap detection)
   - `inferRelations(nodes: HierarchicalNode[]): Promise<AttackRef[]>` (auto-detect attacks)
3. API key check: if empty, show "Enter API key in Settings" message
4. Model: claude-sonnet-4-20250514 (fast, cheap, good enough for structured extraction)

### G2. Extraction Flow

1. User clicks "Extract from text" button
2. Paste box appears (or file upload)
3. LLM call with domain-aware prompt: "Extract a hierarchical argument structure from this text. Use these node types: [domain types]. Return JSON matching HierarchicalNode[]."
4. Preview extracted tree before inserting
5. User can edit, then "Insert" merges into current case

### G3. Gap Detection (LLM-Enhanced)

1. When scheme is tagged, offer "AI Gap Analysis" button
2. Sends node tree + scheme + critical questions to LLM
3. Returns natural-language assessment of which CQs are addressed and which are vulnerable
4. More nuanced than keyword matching

### G4. Relation Inference

1. "Suggest Attacks" button in Analysis panel
2. LLM reads all nodes, suggests which nodes attack which
3. Returns `AttackRef[]` with attack types
4. User reviews and accepts/rejects each suggestion

---

## Phase H: Export & Polish (1 session)

### H1. Export to Word (.docx)

Use `docx` npm package:
- Hierarchical outline with proper heading levels
- Type badges as bold labels
- Body text as paragraphs
- Source as footnotes
- Status indicators (In/Out) as colored markers

### H2. Domain Switching Post-Creation

Add domain dropdown to case settings (not just creation).
- On switch: remap node types where possible (Claim -> Claim, Evidence -> Evidence)
- Warn about unmappable types
- Re-scaffold if needed

### H3. Constraint Wiring

The engine's constraint system exists but `constraint_violations` is always empty.
- For Mock Trial: auto-generate AND constraints for Elements under each Cause of Action
- For Policy: auto-generate OR constraints for Advantages
- Pass constraints in the `CaseDocument` when calling `engine.load()`

---

## Execution Order

```
A (1 session)  ->  B (1 session)  ->  C (2 sessions)
                                        |
                                        v
                                   D (1-2 sessions)
                                        |
                                        v
                                   E (1 session)  ->  F (1 session)  ->  G (2 sessions)  ->  H (1 session)
```

**Critical path:** A -> B -> C. Everything else can be parallelized after C.

**Total estimate:** 8-10 sessions if done sequentially. Phases D, E, F are independent of each other and can be interleaved.

---

## What NOT to Do

- Don't rewrite the Rust engine. It's overbuilt for Phase 1 and ready for Phase 2. Just wire it up.
- Don't add a backend. IndexedDB + client-side WASM is the right architecture for a downloadable tool.
- Don't add user accounts, cloud sync, or collaboration features. Out of scope.
- Don't optimize performance until there's a real problem (trees > 500 nodes).
- Don't build a custom graph layout algorithm. Use an existing library if DependencyGraph needs improvement (dagre, elkjs).
- Don't add more argumentation schemes until the gap analysis UI is proven useful.
- Don't touch TuiShell or theme system. It works.

---

## Files Touched Per Phase

| Phase | New Files | Modified Files |
|-------|-----------|----------------|
| A | 0 | App.tsx, Outliner.tsx, FlowView.tsx, DependencyGraph.tsx, AnalysisPanel.tsx, types.ts |
| B | SlashCommandMenu.tsx | Outliner.tsx |
| C | 0 | store.ts, App.tsx, Outliner.tsx, NodeDetail.tsx, DependencyGraph.tsx |
| D | SpeechView.tsx | types.ts, App.tsx, FlowView.tsx, store.ts |
| E | BlockLibrary.tsx | store.ts, App.tsx, Sidebar.tsx |
| F | ParadigmEditor.tsx | store.ts, App.tsx, Sidebar.tsx |
| G | llm.ts, Settings.tsx | App.tsx, AnalysisPanel.tsx, NodeDetail.tsx |
| H | 0 | ExportImport.tsx, store.ts, Sidebar.tsx |
