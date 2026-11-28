# Register

Adaptive content engine for teachers. Part of the [R-Suite](../) monorepo.

## What it does

You paste text, set a target reading level and the actual age of your students, pick up to 3 skills, and Register rewrites the content using your selected local or hosted model. The output preserves meaning while adjusting readability, vocabulary, sentence structure, and scaffolding to match where your students actually are.

The key architectural decision: grade level and age are separate inputs. A 17-year-old reading at a 3rd grade level is not a 3rd grader. The prompt treats them differently. That distinction is load-bearing; collapsing it produces content that is either condescending or inaccessible.

Built for special education, ELL, and intervention contexts, where the gap between chronological age and reading level is the whole problem.

## Skills

**ELA (14):** Phonemic Awareness, Phonics/Decoding, Fluency, Vocabulary, Reading Comprehension, Text Structure, Inferencing, Summarization, Writing Mechanics, Sentence Fluency, Paragraph Organization, Figurative Language, Research/Informational Writing, Critical Analysis

**Math (6):** Number Sense, Operations/Computation, Fractions/Decimals/Percents, Algebraic Reasoning, Geometry/Spatial Reasoning, Data/Statistics Reasoning

## Content types

Reading Passage, Word Problem, Science, Social Studies, Procedural

## Readability frameworks

Grade Level, Lexile, Fountas & Pinnell, Flesch-Kincaid. Pick the one your school uses.

## ELL/WIDA support

WIDA Levels 1-6, BICS/CALP awareness, cognate flagging for Spanish-English transfer.

## Other features

- Mismatch warnings when your settings conflict (e.g., a skill that does not make sense at the selected level)
- Presets for common scenarios
- History: last 100 adaptations stored locally via IndexedDB
- Export: clipboard, `.txt` with metadata, `.docx` with annotations

## Setup

```bash
npm install
npm run dev
```

In a second terminal, start the backend:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r server/requirements.txt
python server/server.py
```

Open Settings, choose a provider, and enter a model name. Ollama and LM Studio work without an API key. Other OpenAI-compatible servers and Anthropic are supported; Claude Code CLI is an explicit option when installed. There is no automatic provider fallback. The development frontend proxies `/api` to `127.0.0.1:8000`; production hosting must provide the same route.

See [model setup](../shared/README.md). Keep the backend bound to loopback for personal use.

## Stack

React 19, TypeScript, Vite 7, Tailwind CSS v4; FastAPI backend; IndexedDB history. Model requests use the configured backend.
