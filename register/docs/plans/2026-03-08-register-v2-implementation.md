# Register v2 Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Rebuild Register as a dark-themed, research-informed adaptive content tool with a Python backend billing through Claude Max CLI.

**Architecture:** React + TypeScript + Vite frontend talks to a FastAPI Python backend. Backend routes calls through `claude -p` CLI (Max billing) or Anthropic SDK (API key fallback). IndexedDB for history, localStorage for settings. No cloud, no accounts.

**Tech Stack:** React 19, TypeScript 5.9, Vite 7, Tailwind v4, FastAPI, anthropic Python SDK, docx (npm package for .docx export)

**Design doc:** `docs/plans/2026-03-08-register-v2-design.md`

---

## Phase 1: Backend (Python server)

### Task 1: Create FastAPI server with CLI route

**Files:**
- Create: `server/server.py`
- Create: `server/client.py`
- Create: `server/requirements.txt`

**Step 1: Create requirements.txt**

```
fastapi>=0.115.0
uvicorn>=0.34.0
anthropic>=0.78.0
```

**Step 2: Create client.py (adapted from polycameralism)**

```python
"""
Hybrid model client for Register.
CLI route (Max billing) or SDK route (API key).
"""

import subprocess
import json
import os
import shutil
from typing import Optional

_CLAUDE_CLI = shutil.which("claude")
CLI_AVAILABLE = _CLAUDE_CLI is not None


def call_via_cli(system: str, user_message: str, max_tokens: int = 4096) -> str:
    """Call claude CLI using Max subscription. No token cost."""
    env = {k: v for k, v in os.environ.items() if k != "CLAUDECODE"}

    result = subprocess.run(
        [
            _CLAUDE_CLI, "-p",
            "--model", "sonnet",
            "--system-prompt", system,
            "--output-format", "json",
            "--tools", "",
        ],
        input=user_message,
        capture_output=True,
        text=True,
        timeout=120,
        env=env,
    )

    if result.returncode != 0:
        raise RuntimeError(f"Claude CLI failed (exit {result.returncode}): {result.stderr}")

    try:
        output = json.loads(result.stdout)
        return output.get("result", result.stdout).strip()
    except json.JSONDecodeError:
        return result.stdout.strip()


def call_via_sdk(api_key: str, system: str, user_message: str, max_tokens: int = 4096) -> str:
    """Call via anthropic SDK with user-provided API key."""
    import anthropic
    client = anthropic.Anthropic(api_key=api_key)

    response = client.messages.create(
        model="claude-sonnet-4-20250514",
        max_tokens=max_tokens,
        system=system,
        messages=[{"role": "user", "content": user_message}],
    )

    return response.content[0].text
```

**Step 3: Create server.py**

```python
"""
Register v2 backend.
FastAPI server proxying adaptation requests to Claude via CLI or SDK.
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
import json

from client import call_via_cli, call_via_sdk, CLI_AVAILABLE

app = FastAPI(title="Register API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:4173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class AdaptRequest(BaseModel):
    system_prompt: str
    user_message: str
    api_key: Optional[str] = None
    max_tokens: int = 4096


class StatusResponse(BaseModel):
    cli_available: bool
    status: str


@app.get("/api/status")
def status() -> StatusResponse:
    return StatusResponse(
        cli_available=CLI_AVAILABLE,
        status="ok",
    )


@app.post("/api/adapt")
def adapt(req: AdaptRequest):
    try:
        if req.api_key:
            raw = call_via_sdk(req.api_key, req.system_prompt, req.user_message, req.max_tokens)
        elif CLI_AVAILABLE:
            raw = call_via_cli(req.system_prompt, req.user_message, req.max_tokens)
        else:
            raise HTTPException(
                status_code=400,
                detail="No API key provided and Claude CLI not available. Enter an API key in Settings.",
            )
        return {"raw_response": raw}
    except RuntimeError as e:
        raise HTTPException(status_code=502, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)
```

**Step 4: Test the server manually**

Run: `cd server && pip install -r requirements.txt && python server.py`
Expected: Server starts on http://127.0.0.1:8000
Test: `curl http://127.0.0.1:8000/api/status`
Expected: `{"cli_available": true, "status": "ok"}`

**Step 5: Commit**

```bash
git add server/
git commit -m "feat: add FastAPI backend with CLI/SDK dual routing"
```

---

## Phase 2: Engine Upgrades (types, taxonomy, prompt, validation)

### Task 2: Update types for v2 features

**Files:**
- Modify: `src/engine/types.ts`

**Step 1: Update types**

Replace the full contents of `src/engine/types.ts` with:

```typescript
// Register Engine Types v2

export type ContentType =
  | "reading_passage"
  | "word_problem"
  | "science_text"
  | "social_studies_text"
  | "procedural_text";

/** Grade level: K=0, 1-12 */
export type GradeLevel = number;

export type SkillDomain = "ela" | "math";

export interface Skill {
  id: string;
  label: string;
  domain: SkillDomain;
  description: string;
  strategy: string;
}

export interface SkillInteraction {
  skills: [string, string];
  type: "compatible" | "tensioned";
  resolution: string;
}

export interface ContentTypeMismatch {
  contentType: ContentType;
  skillId: string;
  warning: string;
}

export interface AdaptationRequest {
  content: string;
  contentType: ContentType;
  gradeLevel: GradeLevel;
  audienceAge: number;
  skills: string[];
  teacherNotes?: string;
  ellMode?: boolean;
  widaLevel?: number; // 1-6
}

export interface AdaptationNote {
  original_segment: string;
  adapted_segment: string;
  rationale: string;
  skills_addressed: string[];
  tension_resolution?: string;
}

export interface ReadabilityMetrics {
  estimated_original_grade_level: number;
  estimated_adapted_grade_level: number;
  lexile_estimate_original?: number;
  lexile_estimate_adapted?: number;
  fp_level_original?: string;
  fp_level_adapted?: string;
  fk_score_original?: number;
  fk_score_adapted?: number;
}

export interface AdaptationResponse {
  adapted_content: string;
  adaptation_notes: AdaptationNote[];
  readability_metrics: ReadabilityMetrics;
  warnings: string[];
}

// Preset bundles
export interface PresetBundle {
  id: string;
  label: string;
  description: string;
  skills: string[];
  gradeDelta?: number; // negative = below current grade
  ellMode?: boolean;
  widaLevel?: number;
}

// History entry
export interface HistoryEntry {
  id: string;
  timestamp: number;
  request: AdaptationRequest;
  response: AdaptationResponse;
}
```

**Step 2: Commit**

```bash
git add src/engine/types.ts
git commit -m "feat: update types for v2 (ELL, readability mappings, presets, history)"
```

### Task 3: Add ELL/WIDA prompt section to prompt.ts

**Files:**
- Modify: `src/engine/prompt.ts`

**Step 1: Add WIDA prompt section**

After the age/grade decoupling section in `buildSystemPrompt`, add a new section for ELL mode. Insert after the `isDecoupled` block (after line ~68):

```typescript
// ── 2b. ELL/WIDA Mode ──
if (request.ellMode && request.widaLevel) {
  const widaConstraints: Record<number, string> = {
    1: "Level 1 (Entering): Use simple present tense only. High-frequency words (top 1000). One clause per sentence. Maximum 5-8 words per sentence. Rely on visual support cues (list items, numbered steps, bold key terms). Define every content-area term inline.",
    2: "Level 2 (Emerging): Simple sentences with basic connectors (and, but, so). Introduce content vocabulary with immediate context clues. 8-12 words per sentence. Use repetitive sentence frames. Phrase-level responses expected.",
    3: "Level 3 (Developing): Expanded sentences with varied connectors. Content vocabulary with embedded glossing (parenthetical definitions on first use). 10-15 words per sentence. Introduce academic sentence starters.",
    4: "Level 4 (Expanding): Approaching grade-level sentence complexity. Content-specific and some technical vocabulary with context support. Varied sentence lengths. Reduce scaffolding to key terms only.",
    5: "Level 5 (Bridging): Near grade-level complexity. Technical and specialized vocabulary with minimal support. Complex sentences acceptable. Academic register with natural transitions.",
    6: "Level 6 (Reaching): Grade-level language. No additional linguistic scaffolding needed beyond standard adaptation.",
  };

  sections.push(`ELL/WIDA MODE ACTIVE — WIDA Level ${request.widaLevel}

This student is an English Language Learner. Apply WIDA-aligned linguistic constraints IN ADDITION to the grade-level adaptation.

LINGUISTIC CONSTRAINTS:
${widaConstraints[request.widaLevel] || widaConstraints[3]}

BICS vs. CALP AWARENESS:
- Social/conversational language (BICS) is acquired in 1-2 years. Academic language (CALP) takes 5-7 years.
- This student may sound fluent in conversation but struggle with academic text. Do not assume oral fluency equals reading comprehension.
- Academic vocabulary is the primary barrier. Content words (photosynthesis, democracy, denominator) must be explicitly taught, not assumed.

SCAFFOLDING STRATEGIES:
- Flag academic vocabulary with inline definitions on first use: "erosion (when water or wind wears away land)"
- For Spanish-speaking students, note cognates in parentheses when available: "conclusion (cognate: conclusión)"
- Use visual cues: bold key terms, numbered sequences, bullet points for parallel information
- Front-load key vocabulary before the main content when possible
- Preserve content complexity — simplify the English, not the ideas`);
}
```

**Step 2: Add readability framework instructions to the output schema section**

In the output format section, update the readability_metrics schema to include new fields:

```typescript
// Replace the readability_metrics portion of the output schema in prompt.ts
"readability_metrics": {
  "estimated_original_grade_level": 8.5,
  "estimated_adapted_grade_level": 3.2,
  "lexile_estimate_original": 1050,
  "lexile_estimate_adapted": 510,
  "fp_level_original": "Z",
  "fp_level_adapted": "M",
  "fk_score_original": 8.0,
  "fk_score_adapted": 3.2
}
```

Add a note after the schema: `"For readability_metrics, estimate Lexile scores using sentence length and word frequency patterns. Estimate Fountas & Pinnell levels using the standard grade-to-F&P mapping (K=A-C, 1=C-I, 2=I-M, 3=M-P, 4=P-S, 5=S-V, 6=V-Y, 7-8=W-Z). Estimate Flesch-Kincaid grade level using the standard formula basis (sentence length and syllable count patterns)."`

**Step 3: Add content-type-specific rules for new types**

In the content-type-specific section, add branches for science, social studies, and procedural:

```typescript
} else if (request.contentType === "science_text") {
  sections.push(`CONTENT TYPE: SCIENCE TEXT

Specific instructions for science text adaptation:
- Preserve experimental logic: hypothesis, procedure, observation, conclusion structure
- Maintain all variables (independent, dependent, controlled) and their relationships
- Keep data references intact (numbers, units, measurements)
- Preserve cause-and-effect chains in scientific explanations
- Domain vocabulary (photosynthesis, mitosis, velocity) should be kept with scaffolding, not replaced
- If the text describes a process, maintain the correct sequence of steps
- Preserve any safety warnings or procedural cautions`);
} else if (request.contentType === "social_studies_text") {
  sections.push(`CONTENT TYPE: SOCIAL STUDIES TEXT

Specific instructions for social studies text adaptation:
- Preserve primary source attribution ("According to..." "In the words of...")
- Maintain chronological accuracy and temporal relationships
- Keep multiple perspectives when present; do not flatten to a single viewpoint
- Preserve geographic and cultural specificity (place names, cultural terms)
- Maintain causal chains in historical explanations
- Keep any citations or source references
- Do not sanitize controversial historical content; simplify the language, not the history`);
} else if (request.contentType === "procedural_text") {
  sections.push(`CONTENT TYPE: PROCEDURAL TEXT

Specific instructions for procedural text adaptation:
- Preserve exact step order; never reorder procedural steps
- Keep all safety warnings and cautions, adapting language but not removing them
- Maintain materials/ingredients lists completely
- Use numbered steps for sequential procedures
- Keep measurement units and quantities exact
- Preserve conditional logic ("if X, then Y")
- Use imperative mood for instructions at all grade levels`);
}
```

**Step 4: Commit**

```bash
git add src/engine/prompt.ts
git commit -m "feat: add ELL/WIDA prompting, readability mappings, expanded content types"
```

### Task 4: Update validation for new fields

**Files:**
- Modify: `src/engine/validation.ts`

**Step 1: Add ELL/WIDA validation**

After the skills validation block (after line ~105), add:

```typescript
// ── ELL/WIDA validation ──
if (request.ellMode && request.widaLevel !== undefined) {
  if (request.widaLevel < 1 || request.widaLevel > 6 || !Number.isInteger(request.widaLevel)) {
    errors.push("WIDA level must be an integer from 1 to 6.");
  }
}

if (request.ellMode && !request.widaLevel) {
  warnings.push("ELL mode is enabled but no WIDA level is set. Defaulting to Level 3 (Developing).");
}
```

**Step 2: Commit**

```bash
git add src/engine/validation.ts
git commit -m "feat: add ELL/WIDA validation rules"
```

### Task 5: Add preset bundles

**Files:**
- Create: `src/engine/presets.ts`

**Step 1: Create presets.ts**

```typescript
import type { PresetBundle } from "./types";

export const PRESETS: PresetBundle[] = [
  {
    id: "custom",
    label: "Custom",
    description: "Manual skill selection and configuration.",
    skills: [],
  },
  {
    id: "iep_intervention",
    label: "IEP Intervention",
    description: "Foundational reading skills for students with IEP reading goals. Sets grade 2 levels below current.",
    skills: ["decoding", "fluency", "literal_comprehension"],
    gradeDelta: -2,
  },
  {
    id: "ell_scaffolding",
    label: "ELL Scaffolding",
    description: "Academic language support for English Language Learners. Enables ELL mode.",
    skills: ["vocabulary_in_context", "literal_comprehension", "text_structure"],
    ellMode: true,
    widaLevel: 3,
  },
  {
    id: "below_grade",
    label: "Below-Grade",
    description: "General support for students reading below grade level.",
    skills: ["fluency", "main_idea", "vocabulary_in_context"],
  },
  {
    id: "grade_level_review",
    label: "Grade-Level Review",
    description: "Strengthen higher-order skills at current grade level. No grade change.",
    skills: ["text_structure", "argumentation", "critical_analysis"],
    gradeDelta: 0,
  },
];

export function getPresetById(id: string): PresetBundle | undefined {
  return PRESETS.find((p) => p.id === id);
}
```

**Step 2: Export from index.ts**

Add to `src/engine/index.ts`:
```typescript
export * from "./presets";
```

**Step 3: Commit**

```bash
git add src/engine/presets.ts src/engine/index.ts
git commit -m "feat: add preset skill bundles (IEP, ELL, below-grade, grade-level)"
```

### Task 6: Rewrite api.ts to use backend

**Files:**
- Modify: `src/engine/api.ts`

**Step 1: Replace api.ts contents**

```typescript
// Register Engine API Client v2
// Routes through local FastAPI backend (CLI or SDK)

import type { AdaptationRequest, AdaptationResponse } from "./types";
import { buildSystemPrompt, buildUserMessage } from "./prompt";
import { validateRequest } from "./validation";

const API_BASE = "http://127.0.0.1:8000";

// Session cache
const cache = new Map<string, AdaptationResponse>();

function cacheKey(request: AdaptationRequest): string {
  return JSON.stringify({
    content: request.content,
    contentType: request.contentType,
    gradeLevel: request.gradeLevel,
    audienceAge: request.audienceAge,
    skills: [...request.skills].sort(),
    teacherNotes: request.teacherNotes ?? "",
    ellMode: request.ellMode ?? false,
    widaLevel: request.widaLevel ?? 0,
  });
}

function parseResponseJSON(text: string): AdaptationResponse {
  try {
    return JSON.parse(text) as AdaptationResponse;
  } catch {
    const codeBlockMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?\s*```/);
    if (codeBlockMatch) {
      return JSON.parse(codeBlockMatch[1]) as AdaptationResponse;
    }
    const braceMatch = text.match(/\{[\s\S]*\}/);
    if (braceMatch) {
      return JSON.parse(braceMatch[0]) as AdaptationResponse;
    }
    throw new Error("Could not extract valid JSON from the model response.");
  }
}

function makeErrorResponse(errorMessage: string): AdaptationResponse {
  return {
    adapted_content: "",
    adaptation_notes: [],
    readability_metrics: {
      estimated_original_grade_level: 0,
      estimated_adapted_grade_level: 0,
    },
    warnings: [errorMessage],
  };
}

/** Get API key from localStorage */
export function getStoredApiKey(): string | null {
  return localStorage.getItem("register_api_key");
}

/** Store API key in localStorage */
export function setStoredApiKey(key: string): void {
  localStorage.setItem("register_api_key", key);
}

/** Remove stored API key */
export function clearStoredApiKey(): void {
  localStorage.removeItem("register_api_key");
}

/** Check backend status */
export async function checkBackendStatus(): Promise<{ cli_available: boolean; status: string }> {
  try {
    const res = await fetch(`${API_BASE}/api/status`);
    if (!res.ok) throw new Error("Backend unavailable");
    return await res.json();
  } catch {
    return { cli_available: false, status: "offline" };
  }
}

export async function adaptContent(
  request: AdaptationRequest
): Promise<AdaptationResponse> {
  // Check cache
  const key = cacheKey(request);
  const cached = cache.get(key);
  if (cached) return cached;

  // Validate
  const validation = validateRequest(request);
  if (!validation.valid) {
    return makeErrorResponse(`Validation failed: ${validation.errors.join("; ")}`);
  }

  // Build prompts
  const systemPrompt = buildSystemPrompt(request);
  const userMessage = buildUserMessage(request);
  const apiKey = getStoredApiKey();

  try {
    const res = await fetch(`${API_BASE}/api/adapt`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_prompt: systemPrompt,
        user_message: userMessage,
        api_key: apiKey || undefined,
        max_tokens: 4096,
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Backend error" }));
      return makeErrorResponse(err.detail || `Server error: ${res.status}`);
    }

    const data = await res.json();
    const parsed = parseResponseJSON(data.raw_response);

    // Attach validation warnings
    if (validation.warnings.length > 0) {
      parsed.warnings = [...validation.warnings, ...parsed.warnings];
    }

    cache.set(key, parsed);
    return parsed;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    if (message.includes("Failed to fetch") || message.includes("NetworkError")) {
      return makeErrorResponse("Cannot connect to Register backend. Is the server running? (python server/server.py)");
    }
    return makeErrorResponse(`Error: ${message}`);
  }
}

export function clearCache(): void {
  cache.clear();
}
```

**Step 2: Remove @anthropic-ai/sdk from package.json**

Run: `cd /c/Users/Jessh/r-suite/register && npm uninstall @anthropic-ai/sdk`

The Anthropic SDK is no longer needed on the frontend since all calls go through the Python backend.

**Step 3: Commit**

```bash
git add src/engine/api.ts package.json package-lock.json
git commit -m "feat: rewrite API client to use FastAPI backend with CLI/SDK routing"
```

---

## Phase 3: Design System + Layout Rebuild

### Task 7: Update design tokens (index.css)

**Files:**
- Modify: `src/index.css`

**Step 1: Replace index.css**

```css
@import "tailwindcss";

@theme {
  /* Register v2 design tokens — derived from synestheizure */
  --color-bg: #0d0d0d;
  --color-surface: #1a1a1a;
  --color-surface-elevated: #222222;
  --color-text-primary: #e5e7eb;
  --color-text-secondary: rgba(229, 231, 235, 0.6);
  --color-border: rgba(229, 231, 235, 0.12);
  --color-border-active: rgba(229, 231, 235, 0.25);

  /* Semantic: rust family */
  --color-rust-amber: #ffb432;
  --color-rust-deep: #b7410e;
  --color-rust-blood: #ff2a00;

  /* Semantic: pine family */
  --color-pine-cyan: #00ffff;
  --color-pine-ice: #a5f3fc;
  --color-pine-deep: #004d40;

  /* Functional aliases */
  --color-accent: #ffb432;
  --color-ela: #00ffff;
  --color-math: #004d40;
  --color-warning: #b7410e;
  --color-error: #ff2a00;

  /* Typography */
  --font-mono: 'JetBrains Mono', 'Fira Code', ui-monospace, monospace;
}

@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 400 700;
  font-display: swap;
  src: url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&display=swap');
}

body {
  margin: 0;
  font-family: var(--font-mono);
  color: var(--color-text-primary);
  background-color: var(--color-bg);
  line-height: 1.6;
  font-size: 13px;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

/* Selection */
::selection {
  background-color: var(--color-rust-deep);
  color: #ffffff;
}

/* Scrollbar */
::-webkit-scrollbar {
  width: 6px;
}
::-webkit-scrollbar-track {
  background: var(--color-bg);
}
::-webkit-scrollbar-thumb {
  background: var(--color-pine-deep);
}
::-webkit-scrollbar-thumb:hover {
  background: var(--color-pine-cyan);
}

/* Focus */
:focus-visible {
  outline: 1px solid var(--color-pine-cyan);
  outline-offset: -1px;
}
:focus:not(:focus-visible) {
  outline: none;
}

/* Range slider */
input[type="range"] {
  accent-color: var(--color-rust-amber);
}

/* Number input spinner hide */
input[type="number"]::-webkit-inner-spin-button,
input[type="number"]::-webkit-outer-spin-button {
  -webkit-appearance: none;
  margin: 0;
}
input[type="number"] {
  -moz-appearance: textfield;
}
```

**Step 2: Add JetBrains Mono to index.html**

In `index.html`, add to `<head>`:
```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet">
```

**Step 3: Commit**

```bash
git add src/index.css index.html
git commit -m "feat: dark theme design tokens derived from synestheizure palette"
```

### Task 8: Rebuild App.tsx with top nav + tabbed layout

**Files:**
- Modify: `src/App.tsx`

**Step 1: Rewrite App.tsx**

```tsx
import { useState, useCallback, useEffect } from 'react';
import type { ContentType, AdaptationResponse, HistoryEntry } from './engine/types';
import { adaptContent, checkBackendStatus } from './engine/api';
import { validateRequest } from './engine/validation';
import { PRESETS, getPresetById } from './engine/presets';
import NavBar from './components/NavBar';
import AdaptView from './components/AdaptView';
import HistoryView from './components/HistoryView';
import SettingsView from './components/SettingsView';
import { saveEntry, loadEntries } from './lib/history';

type View = 'adapt' | 'history' | 'settings';

function App() {
  // Navigation
  const [view, setView] = useState<View>('adapt');

  // Backend status
  const [backendStatus, setBackendStatus] = useState<{ cli_available: boolean; status: string }>({ cli_available: false, status: 'checking' });

  // Adapt state
  const [content, setContent] = useState('');
  const [contentType, setContentType] = useState<ContentType>('reading_passage');
  const [gradeLevel, setGradeLevel] = useState(5);
  const [audienceAge, setAudienceAge] = useState(10);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [teacherNotes, setTeacherNotes] = useState('');
  const [ellMode, setEllMode] = useState(false);
  const [widaLevel, setWidaLevel] = useState(3);
  const [activePreset, setActivePreset] = useState('custom');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<AdaptationResponse | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  // History
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>([]);

  // Check backend on mount
  useEffect(() => {
    checkBackendStatus().then(setBackendStatus);
  }, []);

  // Load history on mount
  useEffect(() => {
    loadEntries().then(setHistoryEntries);
  }, []);

  const handlePresetChange = useCallback((presetId: string) => {
    setActivePreset(presetId);
    const preset = getPresetById(presetId);
    if (!preset || presetId === 'custom') return;

    setSelectedSkills(preset.skills);
    if (preset.ellMode !== undefined) setEllMode(preset.ellMode);
    if (preset.widaLevel !== undefined) setWidaLevel(preset.widaLevel);
    if (preset.gradeDelta !== undefined && preset.gradeDelta !== 0) {
      setGradeLevel((prev) => Math.max(0, Math.min(12, prev + preset.gradeDelta!)));
    }
  }, []);

  const handleSkillToggle = useCallback((skillId: string) => {
    setActivePreset('custom');
    setSelectedSkills((prev) =>
      prev.includes(skillId)
        ? prev.filter((id) => id !== skillId)
        : prev.length < 3
          ? [...prev, skillId]
          : prev
    );
  }, []);

  const handleGenerate = useCallback(async () => {
    if (!content.trim() || selectedSkills.length === 0) return;

    const request = {
      content,
      contentType,
      gradeLevel,
      audienceAge,
      skills: selectedSkills,
      teacherNotes: teacherNotes || undefined,
      ellMode: ellMode || undefined,
      widaLevel: ellMode ? widaLevel : undefined,
    };

    const validation = validateRequest(request);
    setWarnings(validation.warnings);

    if (!validation.valid) {
      setWarnings([...validation.errors, ...validation.warnings]);
      return;
    }

    setIsLoading(true);
    setResult(null);

    try {
      const response = await adaptContent(request);
      setResult(response);
      if (response.warnings.length > 0) {
        setWarnings((prev) => [...prev, ...response.warnings]);
      }

      // Save to history
      if (response.adapted_content) {
        const entry: HistoryEntry = {
          id: crypto.randomUUID(),
          timestamp: Date.now(),
          request,
          response,
        };
        await saveEntry(entry);
        setHistoryEntries((prev) => [entry, ...prev].slice(0, 100));
      }
    } catch {
      setWarnings((prev) => [...prev, 'Failed to connect to backend.']);
    } finally {
      setIsLoading(false);
    }
  }, [content, contentType, gradeLevel, audienceAge, selectedSkills, teacherNotes, ellMode, widaLevel]);

  const handleLoadFromHistory = useCallback((entry: HistoryEntry) => {
    setContent(entry.request.content);
    setContentType(entry.request.contentType);
    setGradeLevel(entry.request.gradeLevel);
    setAudienceAge(entry.request.audienceAge);
    setSelectedSkills(entry.request.skills);
    setTeacherNotes(entry.request.teacherNotes || '');
    setEllMode(entry.request.ellMode || false);
    setWidaLevel(entry.request.widaLevel || 3);
    setResult(entry.response);
    setWarnings([]);
    setView('adapt');
  }, []);

  return (
    <div className="flex flex-col h-screen bg-[var(--color-bg)]">
      <NavBar
        view={view}
        onViewChange={setView}
        backendStatus={backendStatus}
      />

      <main className="flex-1 min-h-0 overflow-hidden">
        {view === 'adapt' && (
          <AdaptView
            content={content}
            onContentChange={setContent}
            contentType={contentType}
            onContentTypeChange={setContentType}
            gradeLevel={gradeLevel}
            onGradeChange={setGradeLevel}
            audienceAge={audienceAge}
            onAgeChange={setAudienceAge}
            selectedSkills={selectedSkills}
            onSkillToggle={handleSkillToggle}
            teacherNotes={teacherNotes}
            onTeacherNotesChange={setTeacherNotes}
            ellMode={ellMode}
            onEllModeChange={setEllMode}
            widaLevel={widaLevel}
            onWidaLevelChange={setWidaLevel}
            activePreset={activePreset}
            onPresetChange={handlePresetChange}
            isLoading={isLoading}
            result={result}
            warnings={warnings}
            onGenerate={handleGenerate}
          />
        )}
        {view === 'history' && (
          <HistoryView
            entries={historyEntries}
            onLoad={handleLoadFromHistory}
            onEntriesChange={setHistoryEntries}
          />
        )}
        {view === 'settings' && (
          <SettingsView backendStatus={backendStatus} />
        )}
      </main>
    </div>
  );
}

export default App;
```

**Step 2: Commit**

```bash
git add src/App.tsx
git commit -m "feat: rebuild App with tabbed navigation (adapt/history/settings)"
```

### Task 9: Create NavBar component

**Files:**
- Create: `src/components/NavBar.tsx`

**Step 1: Write NavBar**

```tsx
type View = 'adapt' | 'history' | 'settings';

interface NavBarProps {
  view: View;
  onViewChange: (view: View) => void;
  backendStatus: { cli_available: boolean; status: string };
}

export default function NavBar({ view, onViewChange, backendStatus }: NavBarProps) {
  const tabs: { id: View; label: string }[] = [
    { id: 'adapt', label: 'Adapt' },
    { id: 'history', label: 'History' },
    { id: 'settings', label: 'Settings' },
  ];

  const statusColor =
    backendStatus.status === 'ok'
      ? backendStatus.cli_available
        ? 'bg-[var(--color-pine-cyan)]'
        : 'bg-[var(--color-rust-amber)]'
      : 'bg-[var(--color-error)]';

  const statusLabel =
    backendStatus.status === 'ok'
      ? backendStatus.cli_available
        ? 'CLI (Max)'
        : 'API Key'
      : backendStatus.status === 'checking'
        ? 'Connecting...'
        : 'Offline';

  return (
    <nav className="flex items-center h-10 px-4 border-b border-[var(--color-border)] bg-[var(--color-bg)] shrink-0">
      {/* Wordmark */}
      <div className="flex items-baseline gap-2 mr-8">
        <span className="text-[15px] font-bold tracking-tight text-[var(--color-accent)]">
          Register
        </span>
        <span className="text-[10px] uppercase tracking-widest text-[var(--color-text-secondary)]">
          Adaptive Content Engine
        </span>
      </div>

      {/* Tabs */}
      <div className="flex gap-0">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => onViewChange(tab.id)}
            className={`px-4 h-10 text-[12px] font-medium tracking-wide uppercase transition-colors cursor-pointer border-b-2 ${
              view === tab.id
                ? 'text-[var(--color-text-primary)] border-[var(--color-accent)]'
                : 'text-[var(--color-text-secondary)] border-transparent hover:text-[var(--color-text-primary)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Status */}
      <div className="ml-auto flex items-center gap-2">
        <span className={`w-1.5 h-1.5 ${statusColor}`} />
        <span className="text-[10px] uppercase tracking-wide text-[var(--color-text-secondary)]">
          {statusLabel}
        </span>
      </div>
    </nav>
  );
}
```

**Step 2: Commit**

```bash
git add src/components/NavBar.tsx
git commit -m "feat: add NavBar with tabs and backend status indicator"
```

### Task 10: Create AdaptView (main adaptation interface)

**Files:**
- Create: `src/components/AdaptView.tsx`

**Step 1: Write AdaptView**

This is the largest component. It composes the input panel, output panel, skills selector, and controls into the main view.

```tsx
import { useMemo, useState } from 'react';
import type { ContentType, AdaptationResponse } from '../engine/types';
import { PRESETS } from '../engine/presets';
import { ELA_SKILLS, MATH_SKILLS, getMismatches, getInteraction } from '../engine/taxonomy';
import SkillChip from './SkillChip';
import WarningBanner from './WarningBanner';
import ResultPanel from './ResultPanel';

const CONTENT_TYPES: { id: ContentType; label: string }[] = [
  { id: 'reading_passage', label: 'Reading Passage' },
  { id: 'word_problem', label: 'Word Problem' },
  { id: 'science_text', label: 'Science' },
  { id: 'social_studies_text', label: 'Social Studies' },
  { id: 'procedural_text', label: 'Procedural' },
];

interface AdaptViewProps {
  content: string;
  onContentChange: (v: string) => void;
  contentType: ContentType;
  onContentTypeChange: (v: ContentType) => void;
  gradeLevel: number;
  onGradeChange: (v: number) => void;
  audienceAge: number;
  onAgeChange: (v: number) => void;
  selectedSkills: string[];
  onSkillToggle: (id: string) => void;
  teacherNotes: string;
  onTeacherNotesChange: (v: string) => void;
  ellMode: boolean;
  onEllModeChange: (v: boolean) => void;
  widaLevel: number;
  onWidaLevelChange: (v: number) => void;
  activePreset: string;
  onPresetChange: (id: string) => void;
  isLoading: boolean;
  result: AdaptationResponse | null;
  warnings: string[];
  onGenerate: () => void;
}

function gradeLabel(g: number): string {
  return g === 0 ? 'K' : String(g);
}

export default function AdaptView(props: AdaptViewProps) {
  const {
    content, onContentChange, contentType, onContentTypeChange,
    gradeLevel, onGradeChange, audienceAge, onAgeChange,
    selectedSkills, onSkillToggle, teacherNotes, onTeacherNotesChange,
    ellMode, onEllModeChange, widaLevel, onWidaLevelChange,
    activePreset, onPresetChange, isLoading, result, warnings, onGenerate,
  } = props;

  const [skillsExpanded, setSkillsExpanded] = useState(true);

  const wordCount = useMemo(() => {
    const trimmed = content.trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).length;
  }, [content]);

  const maxSelected = selectedSkills.length >= 3;
  const canGenerate = content.trim().length > 0 && selectedSkills.length > 0 && !isLoading;

  // Live warnings
  const mismatches = getMismatches(contentType, selectedSkills);
  const tensions: string[] = [];
  for (let i = 0; i < selectedSkills.length; i++) {
    for (let j = i + 1; j < selectedSkills.length; j++) {
      const interaction = getInteraction(selectedSkills[i], selectedSkills[j]);
      if (interaction?.type === 'tensioned') {
        tensions.push(interaction.resolution);
      }
    }
  }
  const liveWarnings = [...mismatches.map((m) => m.warning), ...tensions];
  const allWarnings = [...new Set([...liveWarnings, ...warnings])];

  return (
    <div className="flex flex-col h-full">
      {/* Top controls bar */}
      <div className="flex items-center gap-4 px-4 py-2 border-b border-[var(--color-border)] bg-[var(--color-surface)]">
        {/* Content type */}
        <div className="flex gap-0">
          {CONTENT_TYPES.map((ct) => (
            <button
              key={ct.id}
              onClick={() => onContentTypeChange(ct.id)}
              className={`px-3 py-1 text-[11px] font-medium uppercase tracking-wide transition-colors cursor-pointer ${
                contentType === ct.id
                  ? 'bg-[var(--color-text-primary)] text-[var(--color-bg)]'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-elevated)]'
              }`}
            >
              {ct.label}
            </button>
          ))}
        </div>

        <div className="w-px h-5 bg-[var(--color-border)]" />

        {/* Preset */}
        <select
          value={activePreset}
          onChange={(e) => onPresetChange(e.target.value)}
          className="bg-[var(--color-surface-elevated)] border border-[var(--color-border)] text-[var(--color-text-primary)] text-[11px] px-2 py-1 cursor-pointer focus:outline-none focus:border-[var(--color-accent)]"
        >
          {PRESETS.map((p) => (
            <option key={p.id} value={p.id}>{p.label}</option>
          ))}
        </select>

        <div className="w-px h-5 bg-[var(--color-border)]" />

        {/* Grade */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-wide text-[var(--color-text-secondary)]">Grade</span>
          <input
            type="range"
            min={0}
            max={12}
            value={gradeLevel}
            onChange={(e) => onGradeChange(Number(e.target.value))}
            className="w-24"
          />
          <span className="text-[13px] font-bold text-[var(--color-accent)] w-5 text-center">
            {gradeLabel(gradeLevel)}
          </span>
        </div>

        <div className="w-px h-5 bg-[var(--color-border)]" />

        {/* Age */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-wide text-[var(--color-text-secondary)]">Age</span>
          <input
            type="number"
            min={5}
            max={18}
            value={audienceAge}
            onChange={(e) => onAgeChange(Number(e.target.value))}
            className="w-12 px-1 py-0.5 text-[13px] bg-[var(--color-surface-elevated)] border border-[var(--color-border)] text-[var(--color-text-primary)] text-center focus:outline-none focus:border-[var(--color-accent)]"
          />
        </div>

        <div className="w-px h-5 bg-[var(--color-border)]" />

        {/* ELL toggle */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => onEllModeChange(!ellMode)}
            className={`px-2 py-0.5 text-[10px] uppercase tracking-wide font-medium transition-colors cursor-pointer ${
              ellMode
                ? 'bg-[var(--color-pine-cyan)] text-[var(--color-bg)]'
                : 'text-[var(--color-text-secondary)] border border-[var(--color-border)] hover:text-[var(--color-text-primary)]'
            }`}
          >
            ELL
          </button>
          {ellMode && (
            <select
              value={widaLevel}
              onChange={(e) => onWidaLevelChange(Number(e.target.value))}
              className="bg-[var(--color-surface-elevated)] border border-[var(--color-border)] text-[var(--color-text-primary)] text-[11px] px-1 py-0.5 cursor-pointer focus:outline-none"
            >
              {[1, 2, 3, 4, 5, 6].map((l) => (
                <option key={l} value={l}>WIDA {l}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Main content area: input | output */}
      <div className="flex-1 min-h-0 flex">
        {/* Input column */}
        <div className="w-1/2 flex flex-col border-r border-[var(--color-border)]">
          <div className="relative flex-1 min-h-0">
            <textarea
              value={content}
              onChange={(e) => onContentChange(e.target.value)}
              placeholder="Paste your content here..."
              spellCheck={false}
              className="w-full h-full resize-none bg-transparent px-4 py-3 text-[13px] leading-relaxed text-[var(--color-text-primary)] placeholder:text-[var(--color-text-secondary)] placeholder:opacity-40 focus:outline-none"
            />
            <span className="absolute bottom-2 right-3 text-[10px] text-[var(--color-text-secondary)] select-none">
              {wordCount} words
            </span>
          </div>

          {/* Teacher notes */}
          <div className="border-t border-[var(--color-border)]">
            <textarea
              value={teacherNotes}
              onChange={(e) => onTeacherNotesChange(e.target.value)}
              rows={2}
              placeholder="Teacher notes (optional)..."
              className="w-full resize-none bg-[var(--color-surface)] px-4 py-2 text-[12px] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-secondary)] placeholder:opacity-40 focus:outline-none"
            />
          </div>
        </div>

        {/* Output column */}
        <div className="w-1/2 flex flex-col">
          <ResultPanel
            original={content}
            result={result}
            isLoading={isLoading}
          />
        </div>
      </div>

      {/* Skills bar + generate */}
      <div className="border-t border-[var(--color-border)] bg-[var(--color-surface)]">
        {/* Skills toggle header */}
        <button
          onClick={() => setSkillsExpanded(!skillsExpanded)}
          className="w-full flex items-center justify-between px-4 py-1.5 cursor-pointer hover:bg-[var(--color-surface-elevated)] transition-colors"
        >
          <span className="text-[10px] uppercase tracking-wide text-[var(--color-text-secondary)]">
            Skills ({selectedSkills.length}/3)
          </span>
          <span className="text-[10px] text-[var(--color-text-secondary)]">
            {skillsExpanded ? '▾' : '▸'}
          </span>
        </button>

        {skillsExpanded && (
          <div className="px-4 pb-2">
            <div className="mb-2">
              <p className="text-[9px] uppercase tracking-widest text-[var(--color-ela)] mb-1 font-medium">ELA</p>
              <div className="flex flex-wrap gap-1">
                {ELA_SKILLS.map((skill) => (
                  <SkillChip
                    key={skill.id}
                    skill={skill}
                    selected={selectedSkills.includes(skill.id)}
                    disabled={maxSelected}
                    onToggle={() => onSkillToggle(skill.id)}
                  />
                ))}
              </div>
            </div>
            <div>
              <p className="text-[9px] uppercase tracking-widest text-[var(--color-pine-deep)] mb-1 font-medium" style={{ color: '#3a7d44' }}>Math</p>
              <div className="flex flex-wrap gap-1">
                {MATH_SKILLS.map((skill) => (
                  <SkillChip
                    key={skill.id}
                    skill={skill}
                    selected={selectedSkills.includes(skill.id)}
                    disabled={maxSelected}
                    onToggle={() => onSkillToggle(skill.id)}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Warnings */}
        {allWarnings.length > 0 && (
          <div className="px-4 pb-2">
            <WarningBanner warnings={allWarnings} />
          </div>
        )}

        {/* Generate button */}
        <div className="px-4 py-2 border-t border-[var(--color-border)]">
          <button
            onClick={onGenerate}
            disabled={!canGenerate}
            className={`w-full py-2 text-[12px] font-semibold uppercase tracking-wide transition-colors ${
              canGenerate
                ? 'bg-[var(--color-accent)] text-[var(--color-bg)] hover:opacity-90 cursor-pointer'
                : 'bg-[var(--color-border)] text-[var(--color-text-secondary)] cursor-not-allowed'
            }`}
          >
            {isLoading ? (
              <span className="inline-flex items-center gap-2">
                <span className="w-3 h-3 border-2 border-[var(--color-bg)] border-t-transparent rounded-full animate-spin" />
                Adapting...
              </span>
            ) : (
              'Generate Adaptation'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
```

**Step 2: Commit**

```bash
git add src/components/AdaptView.tsx
git commit -m "feat: add AdaptView with full controls, ELL toggle, presets, skills"
```

### Task 11: Create ResultPanel (replaces ResultView)

**Files:**
- Create: `src/components/ResultPanel.tsx`

**Step 1: Write ResultPanel**

```tsx
import { useState } from 'react';
import type { AdaptationResponse } from '../engine/types';
import { ALL_SKILLS } from '../engine/taxonomy';
import AnnotationCard from './AnnotationCard';
import { exportAsTxt, exportAsDocx } from '../lib/export';

interface ResultPanelProps {
  original: string;
  result: AdaptationResponse | null;
  isLoading: boolean;
}

export default function ResultPanel({ original, result, isLoading }: ResultPanelProps) {
  const [tab, setTab] = useState<'text' | 'annotations'>('text');
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(result.adapted_content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  if (!result && !isLoading) {
    return (
      <div className="flex items-center justify-center h-full text-[var(--color-text-secondary)] text-[12px]">
        Output appears here after generation.
      </div>
    );
  }

  const metrics = result?.readability_metrics;

  return (
    <div className="flex flex-col h-full">
      {/* Readability metrics bar */}
      {metrics && (
        <div className="flex items-center gap-2 px-4 py-1.5 border-b border-[var(--color-border)] text-[11px] bg-[var(--color-surface)] overflow-x-auto">
          <span className="text-[var(--color-text-secondary)]">Grade</span>
          <span className="text-[var(--color-text-primary)]">{metrics.estimated_original_grade_level.toFixed(1)}</span>
          <span className="text-[var(--color-text-secondary)]">&rarr;</span>
          <span className="text-[var(--color-accent)] font-semibold">{metrics.estimated_adapted_grade_level.toFixed(1)}</span>

          {metrics.lexile_estimate_original != null && metrics.lexile_estimate_adapted != null && (
            <>
              <span className="text-[var(--color-border)]">|</span>
              <span className="text-[var(--color-text-secondary)]">Lexile</span>
              <span className="text-[var(--color-text-primary)]">~{metrics.lexile_estimate_original}L</span>
              <span className="text-[var(--color-text-secondary)]">&rarr;</span>
              <span className="text-[var(--color-accent)]">~{metrics.lexile_estimate_adapted}L</span>
            </>
          )}

          {metrics.fp_level_original && metrics.fp_level_adapted && (
            <>
              <span className="text-[var(--color-border)]">|</span>
              <span className="text-[var(--color-text-secondary)]">F&P</span>
              <span className="text-[var(--color-text-primary)]">{metrics.fp_level_original}</span>
              <span className="text-[var(--color-text-secondary)]">&rarr;</span>
              <span className="text-[var(--color-accent)]">{metrics.fp_level_adapted}</span>
            </>
          )}

          {metrics.fk_score_original != null && metrics.fk_score_adapted != null && (
            <>
              <span className="text-[var(--color-border)]">|</span>
              <span className="text-[var(--color-text-secondary)]">FK</span>
              <span className="text-[var(--color-text-primary)]">{metrics.fk_score_original.toFixed(1)}</span>
              <span className="text-[var(--color-text-secondary)]">&rarr;</span>
              <span className="text-[var(--color-accent)]">{metrics.fk_score_adapted.toFixed(1)}</span>
            </>
          )}

          {/* Actions */}
          <div className="ml-auto flex items-center gap-1.5 shrink-0">
            <button
              onClick={handleCopy}
              className="px-2 py-0.5 text-[10px] border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:border-[var(--color-border-active)] transition-colors cursor-pointer"
            >
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button
              onClick={() => result && exportAsTxt(original, result)}
              className="px-2 py-0.5 text-[10px] border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:border-[var(--color-border-active)] transition-colors cursor-pointer"
            >
              .txt
            </button>
            <button
              onClick={() => result && exportAsDocx(original, result)}
              className="px-2 py-0.5 text-[10px] border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:border-[var(--color-border-active)] transition-colors cursor-pointer"
            >
              .docx
            </button>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-[var(--color-border)]">
        <button
          onClick={() => setTab('text')}
          className={`px-4 py-1.5 text-[11px] font-medium uppercase tracking-wide cursor-pointer border-b-2 ${
            tab === 'text'
              ? 'text-[var(--color-text-primary)] border-[var(--color-accent)]'
              : 'text-[var(--color-text-secondary)] border-transparent hover:text-[var(--color-text-primary)]'
          }`}
        >
          Text
        </button>
        <button
          onClick={() => setTab('annotations')}
          className={`px-4 py-1.5 text-[11px] font-medium uppercase tracking-wide cursor-pointer border-b-2 ${
            tab === 'annotations'
              ? 'text-[var(--color-text-primary)] border-[var(--color-accent)]'
              : 'text-[var(--color-text-secondary)] border-transparent hover:text-[var(--color-text-primary)]'
          }`}
        >
          Annotations{result ? ` (${result.adaptation_notes.length})` : ''}
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3">
        {tab === 'text' ? (
          isLoading ? (
            <div className="space-y-2 animate-pulse">
              {[...Array(8)].map((_, i) => (
                <div
                  key={i}
                  className="h-3 bg-[var(--color-surface-elevated)]"
                  style={{ width: `${60 + Math.random() * 35}%` }}
                />
              ))}
              <p className="text-[11px] text-[var(--color-text-secondary)] mt-4">Adapting...</p>
            </div>
          ) : result ? (
            <div className="text-[13px] leading-relaxed text-[var(--color-text-primary)] whitespace-pre-wrap">
              {result.adapted_content}
            </div>
          ) : null
        ) : (
          isLoading ? (
            <p className="text-[11px] text-[var(--color-text-secondary)]">Generating annotations...</p>
          ) : result ? (
            result.adaptation_notes.map((note, i) => (
              <AnnotationCard key={i} note={note} skills={ALL_SKILLS} />
            ))
          ) : null
        )}
      </div>
    </div>
  );
}
```

**Step 2: Commit**

```bash
git add src/components/ResultPanel.tsx
git commit -m "feat: add ResultPanel with readability mappings and export buttons"
```

### Task 12: Restyle SkillChip, WarningBanner, AnnotationCard for dark theme

**Files:**
- Modify: `src/components/SkillChip.tsx`
- Modify: `src/components/WarningBanner.tsx`
- Modify: `src/components/AnnotationCard.tsx`

**Step 1: Update SkillChip.tsx**

Replace the className template with dark-theme-compatible styles:

```tsx
import type { Skill } from '../engine/types';

interface SkillChipProps {
  skill: Skill;
  selected: boolean;
  disabled: boolean;
  onToggle: () => void;
}

export default function SkillChip({ skill, selected, disabled, onToggle }: SkillChipProps) {
  const domainColor = skill.domain === 'ela' ? 'var(--color-ela)' : '#3a7d44';

  return (
    <button
      onClick={onToggle}
      disabled={disabled && !selected}
      title={skill.description}
      className={`
        group relative z-0 hover:z-20 focus:z-20 text-left px-2 py-0.5 text-[11px] border transition-colors cursor-pointer
        ${selected
          ? 'text-[var(--color-bg)] font-medium'
          : disabled
            ? 'opacity-30 cursor-not-allowed border-[var(--color-border)] text-[var(--color-text-secondary)]'
            : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-elevated)]'
        }
      `}
      style={selected ? { backgroundColor: domainColor, borderColor: domainColor } : { borderLeftColor: domainColor, borderLeftWidth: '2px' }}
    >
      {skill.label}
      <span
        className="pointer-events-none absolute left-0 top-full mt-1 z-30 w-52 px-2.5 py-1.5 text-[10px] leading-snug bg-[var(--color-surface-elevated)] text-[var(--color-text-primary)] border border-[var(--color-border)] opacity-0 group-hover:opacity-100 transition-opacity"
      >
        {skill.description}
      </span>
    </button>
  );
}
```

**Step 2: Update WarningBanner.tsx**

```tsx
interface WarningBannerProps {
  warnings: string[];
}

export default function WarningBanner({ warnings }: WarningBannerProps) {
  if (warnings.length === 0) return null;

  return (
    <div className="px-3 py-2 bg-[var(--color-warning)]/10 border border-[var(--color-warning)]/25">
      {warnings.map((w, i) => (
        <p key={i} className="text-[11px] leading-snug text-[var(--color-rust-amber)]">
          {w}
        </p>
      ))}
    </div>
  );
}
```

**Step 3: Update AnnotationCard.tsx**

```tsx
import type { AdaptationNote, Skill } from '../engine/types';

interface AnnotationCardProps {
  note: AdaptationNote;
  skills: Skill[];
}

export default function AnnotationCard({ note, skills }: AnnotationCardProps) {
  const addressedSkills = skills.filter((s) => note.skills_addressed.includes(s.id));

  return (
    <div className="py-3 border-b border-[var(--color-border)] last:border-b-0">
      <div className="flex items-start gap-3 text-[12px]">
        <span className="line-through text-[var(--color-text-secondary)] flex-1">{note.original_segment}</span>
        <span className="text-[var(--color-text-secondary)] select-none shrink-0">&rarr;</span>
        <span className="font-medium text-[var(--color-text-primary)] flex-1">{note.adapted_segment}</span>
      </div>

      <p className="mt-1.5 text-[11px] text-[var(--color-text-secondary)] leading-snug">{note.rationale}</p>

      {note.tension_resolution && (
        <p className="mt-1 text-[11px] text-[var(--color-rust-amber)] leading-snug">
          Tension: {note.tension_resolution}
        </p>
      )}

      {addressedSkills.length > 0 && (
        <div className="flex gap-1.5 mt-2">
          {addressedSkills.map((s) => (
            <span
              key={s.id}
              className="px-1.5 py-0.5 text-[9px] font-medium border"
              style={{
                borderColor: s.domain === 'ela' ? 'var(--color-ela)' : '#3a7d44',
                color: s.domain === 'ela' ? 'var(--color-ela)' : '#3a7d44',
                opacity: 0.8,
              }}
            >
              {s.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
```

**Step 4: Commit**

```bash
git add src/components/SkillChip.tsx src/components/WarningBanner.tsx src/components/AnnotationCard.tsx
git commit -m "feat: restyle components for dark theme"
```

---

## Phase 4: History + Settings + Export

### Task 13: Create IndexedDB history wrapper

**Files:**
- Create: `src/lib/history.ts`

**Step 1: Write history.ts**

```typescript
import type { HistoryEntry } from '../engine/types';

const DB_NAME = 'register';
const STORE_NAME = 'history';
const DB_VERSION = 1;
const MAX_ENTRIES = 100;

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveEntry(entry: HistoryEntry): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  const store = tx.objectStore(STORE_NAME);
  store.put(entry);

  // Prune if over limit
  const all = await loadEntries();
  if (all.length > MAX_ENTRIES) {
    const toDelete = all.slice(MAX_ENTRIES);
    const deleteTx = db.transaction(STORE_NAME, 'readwrite');
    const deleteStore = deleteTx.objectStore(STORE_NAME);
    for (const old of toDelete) {
      deleteStore.delete(old.id);
    }
  }
}

export async function loadEntries(): Promise<HistoryEntry[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.getAll();
    request.onsuccess = () => {
      const entries = request.result as HistoryEntry[];
      entries.sort((a, b) => b.timestamp - a.timestamp);
      resolve(entries);
    };
    request.onerror = () => reject(request.error);
  });
}

export async function deleteEntry(id: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  tx.objectStore(STORE_NAME).delete(id);
}

export async function clearHistory(): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  tx.objectStore(STORE_NAME).clear();
}
```

**Step 2: Commit**

```bash
git add src/lib/history.ts
git commit -m "feat: add IndexedDB history wrapper"
```

### Task 14: Create export utilities

**Files:**
- Create: `src/lib/export.ts`

**Step 1: Install docx**

Run: `cd /c/Users/Jessh/r-suite/register && npm install docx file-saver && npm install -D @types/file-saver`

**Step 2: Write export.ts**

```typescript
import type { AdaptationResponse } from '../engine/types';
import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } from 'docx';
import { saveAs } from 'file-saver';

export function exportAsTxt(original: string, response: AdaptationResponse): void {
  const m = response.readability_metrics;
  const lines = [
    '=== Register Adaptation ===',
    `Date: ${new Date().toISOString()}`,
    `Grade: ${m.estimated_original_grade_level.toFixed(1)} → ${m.estimated_adapted_grade_level.toFixed(1)}`,
    m.lexile_estimate_original != null ? `Lexile: ~${m.lexile_estimate_original}L → ~${m.lexile_estimate_adapted}L` : '',
    m.fp_level_original ? `F&P: ${m.fp_level_original} → ${m.fp_level_adapted}` : '',
    '',
    '--- ORIGINAL ---',
    original,
    '',
    '--- ADAPTED ---',
    response.adapted_content,
    '',
    '--- ANNOTATIONS ---',
    ...response.adaptation_notes.map((n, i) =>
      `${i + 1}. "${n.original_segment}" → "${n.adapted_segment}"\n   ${n.rationale}${n.tension_resolution ? `\n   Tension: ${n.tension_resolution}` : ''}`
    ),
  ].filter(Boolean);

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  saveAs(blob, `register-adaptation-${Date.now()}.txt`);
}

export async function exportAsDocx(original: string, response: AdaptationResponse): Promise<void> {
  const m = response.readability_metrics;

  const doc = new Document({
    sections: [{
      children: [
        new Paragraph({
          text: 'Register Adaptation',
          heading: HeadingLevel.HEADING_1,
        }),
        new Paragraph({
          children: [
            new TextRun({ text: `Date: ${new Date().toLocaleDateString()}`, size: 20 }),
            new TextRun({ text: `  |  Grade: ${m.estimated_original_grade_level.toFixed(1)} → ${m.estimated_adapted_grade_level.toFixed(1)}`, size: 20 }),
          ],
        }),
        new Paragraph({ text: '' }),

        new Paragraph({ text: 'Original', heading: HeadingLevel.HEADING_2 }),
        new Paragraph({ text: original, spacing: { after: 200 } }),

        new Paragraph({ text: 'Adapted', heading: HeadingLevel.HEADING_2 }),
        new Paragraph({ text: response.adapted_content, spacing: { after: 200 } }),

        new Paragraph({ text: 'Annotations', heading: HeadingLevel.HEADING_2 }),
        ...response.adaptation_notes.flatMap((n, i) => [
          new Paragraph({
            children: [
              new TextRun({ text: `${i + 1}. `, bold: true, size: 20 }),
              new TextRun({ text: n.original_segment, strike: true, size: 20 }),
              new TextRun({ text: ' → ', size: 20 }),
              new TextRun({ text: n.adapted_segment, bold: true, size: 20 }),
            ],
          }),
          new Paragraph({
            children: [new TextRun({ text: n.rationale, size: 18, italics: true })],
            spacing: { after: 120 },
          }),
        ]),
      ],
    }],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `register-adaptation-${Date.now()}.docx`);
}
```

**Step 3: Commit**

```bash
git add src/lib/export.ts package.json package-lock.json
git commit -m "feat: add .txt and .docx export"
```

### Task 15: Create HistoryView component

**Files:**
- Create: `src/components/HistoryView.tsx`

**Step 1: Write HistoryView**

```tsx
import type { HistoryEntry } from '../engine/types';
import { deleteEntry, clearHistory } from '../lib/history';

interface HistoryViewProps {
  entries: HistoryEntry[];
  onLoad: (entry: HistoryEntry) => void;
  onEntriesChange: (entries: HistoryEntry[]) => void;
}

function gradeLabel(g: number): string {
  return g === 0 ? 'K' : String(g);
}

export default function HistoryView({ entries, onLoad, onEntriesChange }: HistoryViewProps) {
  const handleDelete = async (id: string) => {
    await deleteEntry(id);
    onEntriesChange(entries.filter((e) => e.id !== id));
  };

  const handleClearAll = async () => {
    await clearHistory();
    onEntriesChange([]);
  };

  if (entries.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-[var(--color-text-secondary)] text-[12px]">
        No adaptation history yet.
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--color-border)]">
        <span className="text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)]">
          {entries.length} adaptation{entries.length !== 1 ? 's' : ''}
        </span>
        <button
          onClick={handleClearAll}
          className="text-[10px] text-[var(--color-error)] hover:underline cursor-pointer"
        >
          Clear all
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {entries.map((entry) => {
          const m = entry.response.readability_metrics;
          const preview = entry.request.content.slice(0, 80).replace(/\n/g, ' ');
          const date = new Date(entry.timestamp);

          return (
            <div
              key={entry.id}
              className="flex items-start gap-3 px-4 py-3 border-b border-[var(--color-border)] hover:bg-[var(--color-surface)] transition-colors cursor-pointer group"
              onClick={() => onLoad(entry)}
            >
              <div className="flex-1 min-w-0">
                <p className="text-[12px] text-[var(--color-text-primary)] truncate">
                  {preview}...
                </p>
                <div className="flex items-center gap-3 mt-1 text-[10px] text-[var(--color-text-secondary)]">
                  <span>{date.toLocaleDateString()} {date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  <span>Grade {gradeLabel(entry.request.gradeLevel)} / Age {entry.request.audienceAge}</span>
                  <span className="text-[var(--color-accent)]">
                    {m.estimated_original_grade_level.toFixed(1)} &rarr; {m.estimated_adapted_grade_level.toFixed(1)}
                  </span>
                  <span>{entry.request.skills.join(', ')}</span>
                </div>
              </div>
              <button
                onClick={(e) => { e.stopPropagation(); handleDelete(entry.id); }}
                className="text-[10px] text-[var(--color-text-secondary)] hover:text-[var(--color-error)] opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
              >
                delete
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
```

**Step 2: Commit**

```bash
git add src/components/HistoryView.tsx
git commit -m "feat: add HistoryView with load/delete/clear"
```

### Task 16: Create SettingsView component

**Files:**
- Create: `src/components/SettingsView.tsx`

**Step 1: Write SettingsView**

```tsx
import { useState, useEffect } from 'react';
import { getStoredApiKey, setStoredApiKey, clearStoredApiKey, clearCache } from '../engine/api';

interface SettingsViewProps {
  backendStatus: { cli_available: boolean; status: string };
}

export default function SettingsView({ backendStatus }: SettingsViewProps) {
  const [apiKey, setApiKey] = useState('');
  const [saved, setSaved] = useState(false);
  const hasKey = !!getStoredApiKey();

  useEffect(() => {
    const stored = getStoredApiKey();
    if (stored) setApiKey(stored);
  }, []);

  const handleSave = () => {
    if (apiKey.trim()) {
      setStoredApiKey(apiKey.trim());
    } else {
      clearStoredApiKey();
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  const handleClear = () => {
    clearStoredApiKey();
    setApiKey('');
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  return (
    <div className="max-w-lg mx-auto px-6 py-8">
      <h2 className="text-[15px] font-bold text-[var(--color-accent)] mb-6 uppercase tracking-wide">Settings</h2>

      {/* Connection Status */}
      <section className="mb-6">
        <h3 className="text-[11px] uppercase tracking-widest text-[var(--color-text-secondary)] mb-2">Connection</h3>
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] px-4 py-3">
          <div className="flex items-center gap-2 mb-2">
            <span className={`w-2 h-2 ${backendStatus.status === 'ok' ? 'bg-[var(--color-pine-cyan)]' : 'bg-[var(--color-error)]'}`} />
            <span className="text-[12px] text-[var(--color-text-primary)]">
              Backend: {backendStatus.status === 'ok' ? 'Connected' : 'Offline'}
            </span>
          </div>
          {backendStatus.status === 'ok' && (
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 ${backendStatus.cli_available ? 'bg-[var(--color-pine-cyan)]' : 'bg-[var(--color-rust-amber)]'}`} />
              <span className="text-[12px] text-[var(--color-text-primary)]">
                {backendStatus.cli_available ? 'Claude CLI available (Max billing)' : 'CLI not found (API key required)'}
              </span>
            </div>
          )}
          {backendStatus.status !== 'ok' && (
            <p className="text-[11px] text-[var(--color-text-secondary)] mt-1">
              Start the backend: python server/server.py
            </p>
          )}
        </div>
      </section>

      {/* API Key */}
      <section className="mb-6">
        <h3 className="text-[11px] uppercase tracking-widest text-[var(--color-text-secondary)] mb-2">API Key</h3>
        <p className="text-[11px] text-[var(--color-text-secondary)] mb-2">
          {backendStatus.cli_available
            ? 'Optional. CLI route is active (free via Max). API key is only needed if you want to use the SDK route instead.'
            : 'Required. Enter your Anthropic API key to use Register. Stored in browser localStorage only.'}
        </p>
        <div className="flex gap-2">
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="sk-ant-..."
            className="flex-1 px-3 py-1.5 text-[12px] bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-secondary)] placeholder:opacity-40 focus:outline-none focus:border-[var(--color-accent)]"
          />
          <button
            onClick={handleSave}
            className="px-3 py-1.5 text-[11px] font-medium bg-[var(--color-accent)] text-[var(--color-bg)] cursor-pointer hover:opacity-90"
          >
            {saved ? 'Saved' : 'Save'}
          </button>
          {hasKey && (
            <button
              onClick={handleClear}
              className="px-3 py-1.5 text-[11px] border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-error)] hover:border-[var(--color-error)] cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </section>

      {/* Cache */}
      <section className="mb-6">
        <h3 className="text-[11px] uppercase tracking-widest text-[var(--color-text-secondary)] mb-2">Cache</h3>
        <button
          onClick={clearCache}
          className="px-3 py-1.5 text-[11px] border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:border-[var(--color-border-active)] cursor-pointer"
        >
          Clear session cache
        </button>
      </section>

      {/* About */}
      <section>
        <h3 className="text-[11px] uppercase tracking-widest text-[var(--color-text-secondary)] mb-2">About</h3>
        <div className="text-[11px] text-[var(--color-text-secondary)] space-y-1">
          <p>Register v2.0 — Adaptive Content Engine</p>
          <p>Model: claude-sonnet-4-6</p>
          <p>14 ELA skills, 6 math skills, WIDA/ELL support</p>
        </div>
      </section>
    </div>
  );
}
```

**Step 2: Commit**

```bash
git add src/components/SettingsView.tsx
git commit -m "feat: add SettingsView with API key management and status"
```

---

## Phase 5: Cleanup + Vite Config

### Task 17: Update vite.config.ts for backend proxy

**Files:**
- Modify: `vite.config.ts`

**Step 1: Add proxy**

```typescript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
})
```

Then update `API_BASE` in `src/engine/api.ts` from `"http://127.0.0.1:8000"` to `""` (empty string, so it uses the Vite proxy in dev and relative paths in production).

**Step 2: Commit**

```bash
git add vite.config.ts src/engine/api.ts
git commit -m "feat: add Vite proxy for backend API"
```

### Task 18: Remove old components, clean up

**Files:**
- Delete: `src/components/Header.tsx`
- Delete: `src/components/ContentInput.tsx`
- Delete: `src/components/ControlPanel.tsx`
- Delete: `src/components/ResultView.tsx`

These are replaced by NavBar, AdaptView, ResultPanel, SettingsView, HistoryView.

**Step 1: Remove files**

```bash
rm src/components/Header.tsx src/components/ContentInput.tsx src/components/ControlPanel.tsx src/components/ResultView.tsx
```

**Step 2: Create lib directory if missing**

```bash
mkdir -p src/lib
```

**Step 3: Commit**

```bash
git add -A
git commit -m "chore: remove v1 components replaced by v2"
```

### Task 19: Create startup script

**Files:**
- Create: `start.sh`

**Step 1: Write start.sh**

```bash
#!/usr/bin/env bash
# Start Register v2: backend + frontend

echo "Starting Register v2..."

# Start backend
cd server
pip install -q -r requirements.txt
python server.py &
BACKEND_PID=$!
cd ..

# Wait for backend
sleep 2

# Start frontend
npm run dev &
FRONTEND_PID=$!

echo ""
echo "Register v2 running:"
echo "  Frontend: http://localhost:5173"
echo "  Backend:  http://localhost:8000"
echo ""
echo "Press Ctrl+C to stop both"

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null" EXIT
wait
```

**Step 2: Commit**

```bash
chmod +x start.sh
git add start.sh
git commit -m "feat: add start.sh for one-command launch"
```

---

## Summary

**18 tasks across 5 phases:**

| Phase | Tasks | What it does |
|-------|-------|-------------|
| 1. Backend | 1 | FastAPI server with CLI/SDK routing |
| 2. Engine | 2-6 | Types, ELL/WIDA, presets, readability mappings, new API client |
| 3. Design | 7-12 | Dark theme, layout rebuild, component restyling |
| 4. Features | 13-16 | History (IndexedDB), export (.txt/.docx), Settings view |
| 5. Cleanup | 17-19 | Vite proxy, remove old components, startup script |

Each task has exact file paths, complete code, and commit messages.
