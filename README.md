# R-Suite

Eight tools for language analysis, built because I needed them and they didn't exist. I'm a special ed teacher; linguistics is the load-bearing interest, not one among many. Most of these started as "I want to know X about this text" and ended up as a React app with more features than I planned.

All frontend tools run React 19 + TypeScript + Vite + Tailwind CSS v4. Dark theme, monospace typography, keyboard-first. Radish, Resound, Recount, Reflex, and Riposte’s core analysis run without model API keys. Register, Rhetor, Riposte’s optional AI features, and Rector support local models and configurable providers. Rector is Python.

---

## The Tools

**[Radish](radish/)** — Etymology visualizer. Search a word, get its lineage through language families as a force-directed graph. Includes Rootle, a morpheme puzzle game. Wiktionary API; Rootle runs locally.

**[Register](register/)** — Adaptive content rewriter for SpEd, ELL, and intervention contexts. Paste text, set a target grade level, audience age, and skills; the selected model rewrites it with meaning and developmental appropriateness intact. Built around the fact that grade level and cognitive maturity diverge constantly in my classroom and basically no tool accounts for that. 14 ELA skills, 6 math skills. Exports to Word.

**[Riposte](riposte/)** — Computational argument evaluator. Takes a hierarchical argument tree, runs it through a Rust/WASM engine implementing Dung's grounded semantics. Keystone detection, vulnerability analysis, dependency chains. Supports 7 debate formats: LD, Policy, PF, Moot Court, Mock Trial, Legal Brief, Generic.

**[Resound](resound/)** — Prosody analyzer for poetry. CMU Pronouncing Dictionary (100K+ entries). Scansion, meter detection (iambic through spondaic), rhyme scheme, form identification (sonnet through ghazal), sound devices. All analysis local, no API.

**[Rhetor](rhetor/)** — Structural persuasion analysis. Maps how a text persuades, independent of whether any of the claims are true. 16 techniques across 4 categories, interaction pattern detection, tonal-structural divergence flagging. Designed originally for AI safety work; useful for anything you want to read with the hood open.

**[Rector](rector/)** — Multi-agent task orchestrator. Python. Routes tasks through specialized model calls (Claude CLI or configurable local/hosted models): free layers (scanner, classifier, memory, stall detector) to Haiku sensors to Sonnet specialists to Opus escalation. Not a chatbot. A pipeline.

**[Recount](recount/)** — Personal data archaeology. Upload your exports from Twitter, Reddit, Spotify, Discord, ChatGPT, Claude, or Google; get activity dashboards. Client-side only; your data does not leave your browser.

**[Reflex](reflex/)** — Seizure event tracker. Log events, identify patterns, visualize trends. Color-coded seizure types, trigger tracking, post-ictal effects. I have temporal lobe epilepsy; the tools I build tend to reflect my actual life.

---

## Setup

Each tool lives in its own directory.

**Frontend tools (Radish, Register, Riposte, Resound, Rhetor, Recount, Reflex):**

```bash
cd <tool-name>
npm install
npm run dev
```

**Model-backed features:** Open Model settings in Register, Rhetor, or Riposte. Choose Ollama, LM Studio, another OpenAI-compatible server, or Anthropic; enter the model name. Local providers do not need an API key. Register also supports Claude Code CLI and requires its Python backend (`python server/server.py` after installing `server/requirements.txt`).

See [model setup](shared/README.md) for endpoints, local server setup, and browser access. Keep the repository layout intact: the apps import the shared clients from `shared/`.

**Rector:**

```bash
cd rector
pip install -r requirements.txt
python rector.py "task" -d /path/to/project
```

Rector supports Claude Code CLI or local/hosted compatible servers. See [Rector setup](rector/README.md#model-backends) and `rector/SPEC.md` for architecture.

---

## Stack

| Layer | Tech |
|---|---|
| Frontend | React 19 + TypeScript |
| Build | Vite |
| Styles | Tailwind CSS v4 |
| Argument engine | Rust + WASM |
| Pronunciation data | CMU Pronouncing Dictionary |
| AI | Ollama, LM Studio, OpenAI-compatible servers, Anthropic |
| Orchestration | Python + configurable model backend |
