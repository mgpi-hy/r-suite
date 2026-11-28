# Riposte

Computational argument evaluator. Part of the [R-Suite](../) monorepo.

You give it an argument tree. It tells you which nodes are holding the whole thing up, which ones are dead weight, and which ones will take the roof down with them if they go.

## What it does

Riposte runs your argument through a Rust/WASM engine (271KB) implementing Dung's grounded semantics via petgraph. Every node gets labeled In, Out, or Undecided. Then it tells you what that actually means for your case.

**Keystone detection.** Some nodes are load-bearing; remove them and the argument collapses. Riposte finds those.

**Vulnerability ranking.** Not all weak links are equal. Riposte ranks them by how much structural damage their failure produces.

**Dependency tracing.** Follow the chain from any node up to the root, or down to every claim it's propping up.

**Dead node flagging.** Nodes that contribute nothing. Cut them or shore them up.

**What-If Mode.** Remove a node ephemerally and watch what collapses. Non-destructive; it's just stress-testing.

**Paste a case you already have.** From Google Docs, Word or a text outline: headings, bullets, indentation and `1. a. i.` numbering become the nesting, lines are typed from their labels ("Contention 1:", "Card:"), and a cite and card text fold into their tag.

**Round tracking.** Enter each speech's arguments and what they answer. Answers are attacks, so a dropped warrant stays In and an answered one goes Out. Step through the round speech by speech, and see what each side left unanswered.

**Logic check.** Formalize arguments into typed first-order logic (via your configured model, or by pasting any model's reply), confirm how Z3 reads each one, and Riposte finds the minimal sets of your own arguments that cannot all hold. Those conflicts feed the argument engine as attacks. This is Zenith's [world-model-trajectories](https://github.com/bananawalnut/world-model-trajectories) checker; see `public/wmt/NOTICE.md`. Consistency, not truth.

**Receipts.** Exports carry an analysis receipt: SHA-256 digests of the case content, the engine binary and the result. Re-import a file and Riposte says whether the case changed since it was analysed. A digest, not a signature.

## Debate formats

LD, Policy, Public Forum, Moot Court, Mock Trial, Legal Brief, Generic.

Each format comes with appropriate paradigm evaluation: stock issues, policy, kritik, tabula rasa. Slash commands adapt per domain: `/value`, `/plan`, `/issue`, `/theory`.

Walton's top 10 argumentation schemes are built in, with critical question gap analysis. If you're missing the backing for an argument from analogy, it'll say so.

## Views

| View | What it shows |
|---|---|
| Outline | Terminal-style tree editor with status in the gutter (`+` in, `x` out, `?` undecided). This is where you build. |
| Flow | A paper flow: one column per speech in the round's order, each answer on the row of what it answers. Type into any column; click `+` in a cell to answer the argument on that row (or Alt+Enter on an argument); empty cells the next speech should have answered say `dropped`. |
| Graph | Tidy tree with attack edges. Drag, scroll to zoom, `[fit]`. |

Switch with `Ctrl+1`, `Ctrl+2`, `Ctrl+3`. The side panel (`Alt+1`…`5`) holds detail, analysis, round, logic and blocks. Above the view, one line says what the engine found: the keystone, and which argument something rests on alone.

## Keyboard nav

```
Up / Down            previous / next argument
Enter                new argument below (keeps the type)
Shift+Enter          new supporting argument
Tab / Shift+Tab      nest / un-nest
/                    at the start of a line: pick a type
Alt+Up / Alt+Down    move among siblings
Ctrl+.               fold
Backspace            on an empty line: delete it
Ctrl+Z / Ctrl+Shift+Z  undo / redo (per case, coalesces typing)
Alt+R                What-If: cut or restore the current argument
Esc                  leave the line, then leave What-If
:                    command line (cases, open, new, rename, find, keystone, status, export …; type help)
?                    every shortcut
```

## Export

JSON (with receipt), Markdown (with in/out marks and the round), Word, and the receipt on its own.

## Setup

```bash
npm install
npm run dev
```

No backend. The argument editor and WASM analysis run locally without an API key. Optional features (outline extraction, gap and attack suggestions, formalizing arguments for the logic check) use the provider selected in Settings. Ollama and LM Studio run them locally without a key; Anthropic and other OpenAI-compatible servers are also supported. See [model setup](../shared/README.md).

The logic check runs Z3 with threads, which needs cross-origin isolation. The dev server sends the headers; elsewhere the page offers to install a small service worker that adds them (one reload). The 34 MB Z3 binary is downloaded on first use from jsDelivr and refused unless its SHA-256 matches the pinned build.

`npm run typecheck` and `npm run lint` check the code.

## Stack

React 19, TypeScript, Vite 7, Tailwind CSS v4, Rust/WASM (petgraph), IndexedDB via idb-keyval. The logic check adds world-model-trajectories' Rust/WASM core and Z3 4.16 (WASM), both loaded on demand.

## Context

Dung's abstract argumentation framework (1995) treats arguments as nodes and attacks as directed edges, then computes which arguments survive under various semantics. Grounded semantics is the most conservative: a node is In only if every attacker is definitively Out. This makes it the right choice for adversarial contexts where you want to know what you can actually defend, not what you can get away with claiming.

If you did competitive debate, this is what a flow looks like when it can talk back.
