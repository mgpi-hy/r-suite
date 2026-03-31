# Register v2 Design

**Date:** 2026-03-08
**Status:** Approved
**Scope:** Full rebuild: architecture, design, engine, UX

---

## Architecture

- **Frontend:** React + TypeScript + Vite + Tailwind v4
- **Backend:** Python (FastAPI), thin proxy server (~100 lines)
- **Auth:** Dual-path. CLI route for Max subscribers (`claude -p`), API key route for everyone else
- **Model:** claude-sonnet-4-6 via CLI or anthropic SDK
- **Storage:** IndexedDB (history), localStorage (API key, preferences)

## Backend (server.py)

- FastAPI app
- Single POST endpoint: `/api/adapt`
- Accepts: `AdaptationRequest` + optional `api_key` field
- If no API key: routes through `claude -p` CLI (Max billing), pattern from `polycameralism/client.py`
  - Strips CLAUDECODE env var for nested session
  - Uses `--model sonnet`, `--system-prompt`, `--output-format json`, `--tools ""`
- If API key provided: uses `anthropic.Anthropic(api_key=key)` SDK call
- CORS enabled for localhost dev
- Returns: `AdaptationResponse` JSON

## Design System

### Palette (derived from synestheizure website)

```
Background:      #0d0d0d (terminal-bg)
Surface:         #1a1a1a (cards, panels)
Border:          rgba(229, 231, 235, 0.12)
Text primary:    #e5e7eb
Text secondary:  rgba(229, 231, 235, 0.6)
Rust amber:      #ffb432 (headings, accents, active states)
Pine cyan:       #00ffff (links, ELA skills)
Pine ice:        #a5f3fc (hover states)
Pine deep:       #004d40 (math skills, subtle fills)
Rust deep:       #b7410e (warnings, errors)
Rust blood:      #ff2a00 (destructive actions)
```

### Typography

- Primary: JetBrains Mono (monospace everywhere)
- Weights: 400 body, 500 labels, 600 headings, 700 emphasis
- Sizes: 11px labels, 13px body, 14px input, 15px headings

### Aesthetic

Dark mode default. Sharp corners, no border-radius. Thin 1px borders. Uppercase tracking-wide labels. Semantic color only where meaningful. Professional but with personality.

## Layout

### Top Nav Bar

- Left: "Register" wordmark (rust-amber) + "Adaptive Content Engine" subtitle
- Center: mode tabs: **Adapt** | **History** | **Settings**
- Right: connection status indicator (CLI/API), model badge

### Adapt View (main)

- Top bar: content type toggle (Reading Passage | Word Problem | Science | Social Studies | Procedural) + preset dropdown (Custom | IEP Intervention | ELL Scaffolding | Below-Grade | Grade-Level Review)
- Full-width split, two columns:
  - **Left (input):** textarea with word count, grade level slider, audience age input, ELL toggle (WIDA level selector when on)
  - **Right (output):** adapted text or loading skeleton, readability metrics bar (Grade X.X -> Y.Y + Lexile, F&P, FK estimates), copy/export buttons
- Below split: collapsible Skills panel (ELA + Math chips, max 3), Teacher Notes textarea, Warnings banner
- Bottom: Generate button (full width) + Annotations expandable section

### History View

- List of past adaptations from IndexedDB
- Each entry: timestamp, content preview, grade level, skills used, readability delta
- Click to reload into Adapt view
- Delete individual or clear all
- Max 100 entries, auto-prune oldest

### Settings View

- API key input (password field, localStorage)
- Connection mode indicator (CLI available / API key set / neither)
- Cache controls
- About/version

## Engine Upgrades

### A. Readability Framework Mappings (Priority 1)

Add to `ReadabilityMetrics`:
- `lexile_estimate: number`
- `fp_level: string`
- `fk_score: number`

Prompt instructs Claude to estimate these alongside grade level. Display in results bar:
`Grade 8.2 -> 3.1 | Lexile ~1050->510 | F&P Z->M | FK 8.0->3.2`

### B. WIDA/ELL Mode (Priority 2)

New fields on `AdaptationRequest`:
- `ellMode: boolean`
- `widaLevel: 1-6`

When active, prompt adds:
- BICS/CALP awareness section
- Academic vocabulary scaffolding instructions
- Cognate flagging for Spanish speakers
- WIDA level linguistic constraints:
  - Level 1-2: simple present tense, high-frequency words, visual support cues
  - Level 3-4: expanded sentences, content vocabulary with glossing
  - Level 5-6: near grade-level with academic register support

### C. Expanded Content Types (Priority 6)

Add: `science_text`, `social_studies_text`, `procedural_text`

Content-type-specific preservation rules:
- Science: preserve experimental logic, variables, data references
- Social studies: preserve primary source attribution, chronology, multiple perspectives
- Procedural: preserve step order, safety warnings, materials lists

### D. Preset Skill Bundles (Priority 3)

- **IEP Intervention:** decoding + fluency + literal_comprehension, grade 2 below enrollment, age/grade decoupling enabled
- **ELL Scaffolding:** ELL mode on, vocabulary_in_context + literal_comprehension + text_structure
- **Below-Grade:** fluency + main_idea + vocabulary_in_context
- **Grade-Level Review:** no grade change, text_structure + argumentation + critical_analysis

All presets are starting points; teachers can modify after selection.

### E. Adaptation History (Priority 5)

- IndexedDB via simple wrapper
- Save on successful adaptation: request + response + timestamp
- List view with search/filter
- Click to reload (populates all fields)
- Max 100 entries, oldest auto-pruned

### F. Export (Priority 4)

- Copy adapted text (exists)
- Download as .txt (plain text with metadata header)
- Download as .docx (via docx.js: title, metadata, original vs adapted, annotations, readability metrics)

## Research Inputs

Four research documents informed this design:
- `register/reading-levels-research.md` — Lexile, F&P, FK, DRA, ATOS, SPED/ELL
- `register/math-skill-progressions-research.md` — CCSS, CGI, fluency benchmarks
- `register/age-based-content-research.md` — Developmental psych, hi-lo, UDL, trauma-informed
- `LEARNING-SCIENCE-RESEARCH.md` — Cognitive load, Bloom's/DOK, RTI/MTSS, adaptive systems

## Key Design Decisions

1. **CLI-first billing:** Max subscribers pay nothing per call. API key fallback for distribution.
2. **Dark mode default:** Matches brand, reduces eye strain for extended use. Light mode not in v2 scope.
3. **Monospace everywhere:** Consistent with brand. Monospace is more readable for data-heavy displays.
4. **Max 3 skills:** Research confirms cognitive load increases with interaction complexity. 3 is the right ceiling.
5. **Presets over automation:** Teachers want control. Presets accelerate workflow without removing agency.
6. **Local storage only:** No accounts, no cloud, no data concerns. Everything stays on the teacher's machine.
