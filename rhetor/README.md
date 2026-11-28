# Rhetor

Part of the [R-Suite](../) monorepo.

Most fact-checkers ask whether claims are true. Rhetor asks something different: how is this argument trying to convince you, independent of whether it's right.

A factually accurate editorial can be structurally manipulative. A false claim can be delivered without a single persuasion trick. The truth value and the persuasion architecture are orthogonal, and conflating them is how you miss half the picture. Rhetor maps the architecture.

This matters most for AI safety work, where the question isn't "is the model lying" but "is the model deploying persuasion structure that routes around reasoning." That's the context this tool came out of.

## What it does

Paste text. Get an annotated map of how it's working on you.

Rhetor identifies 16 techniques across 4 categories, tags each by severity, flags which ones are load-bearing to the argument versus decorative, detects interaction patterns between techniques, and surfaces tonal-structural divergence (when the tone and the structure are doing opposite things).

### Taxonomy

**Logical/Structural:** Selective Framing, False Dichotomy, Causal Overclaiming, Motte-and-Bailey

**Emotional/Psychological:** Affective Loading, Urgency/Scarcity, Identity Recruitment, Anchoring

**Social/Authority:** Consistency Exploitation, Social Proof, Authority Leveraging, Quantitative Authority

**Linguistic/Rhetorical:** Presupposition Loading, Strategic Vagueness, Rhythmic/Phonetic Persuasion, Register Manipulation

### Severity

Each annotation is tagged `benign`, `moderate`, or `manipulative`. Severity is about structural function, not intent.

### Interaction detection

Some techniques compound. False Dichotomy plus Urgency, for instance: one removes option C, the other removes the time to notice. Rhetor flags these combinations explicitly.

### Sensitivity

Three levels. Low catches only the clearest, most structurally prominent moves. High flags subtler patterns, including techniques that might be unintentional. Default is medium.

## Interface

| Shortcut | Action |
|---|---|
| `Ctrl+Enter` | Analyze |
| `L` / `M` / `H` | Set sensitivity |
| `1` `2` `3` `4` | Toggle category visibility |
| `Ctrl+K` | Command palette |

## Setup

```bash
npm install
npm run dev
```

Open Model settings and select Ollama, LM Studio, another OpenAI-compatible server, or Anthropic. Enter the model name and save. Local servers do not require a key. The example works without any model configuration.

Requests go directly from the browser to the selected endpoint. See [model setup](../shared/README.md) for local endpoints and browser-origin configuration. Use a model capable of following structured JSON instructions.

## Stack

React 19, TypeScript, Vite 7, Tailwind CSS v4; shared configurable model client.
