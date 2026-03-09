# Register

Adaptive content engine for teachers. Paste a text, set target grade level and audience age, select up to 3 skills, and Register rewrites it using Claude while preserving meaning, developmental appropriateness, and instructional alignment.

Built for special education, ELL, and intervention contexts where grade level and cognitive maturity diverge.

## What it does

- **Grade/age decoupling:** A 15-year-old reading at grade 3 gets age-appropriate content at a 3rd-grade reading level. Not a "baby" version of the text.
- **Skill-targeted adaptation:** 14 ELA skills (decoding through critical analysis) and 6 math skills (number sense through data reasoning). Max 3 per adaptation to manage cognitive load.
- **Readability mappings:** Input and output graded across four frameworks: Grade Level, Lexile, Fountas & Pinnell, and Flesch-Kincaid.
- **ELL/WIDA support:** Toggle ELL mode with WIDA levels 1-6. Adds BICS/CALP awareness, academic vocabulary scaffolding, cognate flagging, and level-appropriate linguistic constraints.
- **Preset bundles:** IEP Intervention, ELL Scaffolding, Below-Grade, Grade-Level Review. Starting points that teachers can modify.
- **5 content types:** Reading Passage, Word Problem, Science, Social Studies, Procedural. Each has domain-specific preservation rules.
- **Adaptation history:** Last 100 adaptations stored locally (IndexedDB). Click to reload any previous adaptation.
- **Export:** Copy text, download as .txt (with metadata header), or download as .docx (formatted Word document with original vs. adapted, annotations, and readability metrics).

## Architecture

```
register/
  src/               React + TypeScript + Vite + Tailwind v4
    engine/           Prompt construction, types, taxonomy, validation, presets
    components/       NavBar, AdaptView, ResultPanel, HistoryView, SettingsView, SkillChip, etc.
    lib/              IndexedDB history wrapper, export utilities
  server/             Python FastAPI backend (~60 lines)
    server.py         POST /api/adapt, GET /api/status
    client.py         Dual-route: Claude CLI (Max billing) or Anthropic SDK (API key)
```

**Dual billing model:** If you have a Claude Max subscription with the `claude` CLI installed, adaptations route through CLI at no per-token cost. Otherwise, enter an API key in Settings and it routes through the Anthropic SDK.

## Setup

### Prerequisites

- Node.js 20+
- Python 3.10+
- Either: Claude CLI (`claude` command available) **or** an Anthropic API key

### Install

```bash
# Frontend
cd register
npm install

# Backend
cd server
pip install -r requirements.txt
```

### Run

```bash
# Option 1: startup script (both servers)
./start.sh

# Option 2: manual (two terminals)
# Terminal 1: backend
cd server && uvicorn server:app --host 127.0.0.1 --port 8000

# Terminal 2: frontend
npm run dev
```

Open http://localhost:5173

### API key (if not using Claude CLI)

Go to Settings tab, enter your Anthropic API key. It's stored in localStorage, never sent anywhere except the local backend.

## Design

Dark theme derived from synestheizure.com. JetBrains Mono everywhere. Sharp corners, thin borders, uppercase tracking-wide labels. Rust amber (#ffb432) for accents, pine cyan (#00ffff) for ELA/links.

## Skills taxonomy

**ELA (14):** Decoding, Phonemic Awareness, Fluency, Vocabulary in Context, Literal Comprehension, Inferential Comprehension, Main Idea, Text Structure, Author's Purpose, Figurative Language, Summarization, Argumentation, Critical Analysis, Synthesis

**Math (6):** Number Sense, Operations & Computation, Word Problem Comprehension, Mathematical Reasoning, Measurement & Data, Data Analysis & Interpretation

Skills have interaction rules (compatible/tensioned pairs) and content-type mismatch warnings. The engine surfaces these in real time as you select.

## Tech stack

| Layer | Tech |
|-------|------|
| Frontend | React 19, TypeScript 5.9, Vite 7, Tailwind CSS v4 |
| Backend | Python, FastAPI, uvicorn |
| Model | claude-sonnet-4-20250514 (via CLI or SDK) |
| Storage | IndexedDB (history), localStorage (API key, preferences) |
| Export | docx, file-saver |

## Research

Four research documents informed the engine design:

- `reading-levels-research.md` - Lexile, F&P, FK, DRA, ATOS correlation tables; SPED/ELL considerations
- `math-skill-progressions-research.md` - CCSS progressions, CGI problem types, fluency benchmarks, dyscalculia accommodations
- `age-based-content-research.md` - Developmental psychology, hi-lo content principles, UDL, trauma-informed content
- `LEARNING-SCIENCE-RESEARCH.md` - Cognitive load theory, Bloom's/DOK alignment, RTI/MTSS tiers, adaptive system design
