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

## Debate formats

LD, Policy, Public Forum, Moot Court, Mock Trial, Legal Brief, Generic.

Each format comes with appropriate paradigm evaluation: stock issues, policy, kritik, tabula rasa. Slash commands adapt per domain: `/value`, `/plan`, `/issue`, `/theory`.

Walton's top 10 argumentation schemes are built in, with critical question gap analysis. If you're missing the backing for an argument from analogy, it'll say so.

## Views

| View | What it shows |
|---|---|
| Outliner | Tree editor. This is where you build. |
| FlowView | Card layout. This is where you read. |
| DependencyGraph | SVG with zoom/pan. This is where you find the problems. |

Switch with `Ctrl+1`, `Ctrl+2`, `Ctrl+3`.

## Keyboard nav

```
Enter          new sibling node
Tab            indent (make child)
Shift+Tab      outdent
Ctrl+Z / Y     undo/redo
Ctrl+1/2/3     switch views
```

## Export

JSON, Markdown, Word.

## Setup

```bash
npm install
npm run dev
```

The argument editor and WASM analysis run locally without an API key. Optional argument extraction, gap suggestions, and relation inference use the provider selected in Settings. Ollama and LM Studio run these features locally without a key; Anthropic and other OpenAI-compatible servers are also supported. See [model setup](../shared/README.md).

## Stack

React 19, TypeScript, Vite 7, Tailwind CSS v4, Rust/WASM (petgraph), IndexedDB via idb-keyval. ~7.3K lines, largest tool in the suite.

## Context

Dung's abstract argumentation framework (1995) treats arguments as nodes and attacks as directed edges, then computes which arguments survive under various semantics. Grounded semantics is the most conservative: a node is In only if every attacker is definitively Out. This makes it the right choice for adversarial contexts where you want to know what you can actually defend, not what you can get away with claiming.

If you did competitive debate, this is what a flow looks like when it can talk back.
