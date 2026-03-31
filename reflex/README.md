# Reflex

Seizure event tracker. Part of the [R-Suite](../) monorepo.

Logs events, identifies patterns, visualizes trends. Built for someone with temporal lobe epilepsy who needed to track more than a generic health app bothers to ask about.

## Views

**Log:** chronological list with gap indicators between events; click any entry for full detail.

**Stats:** overview cards (total events, date range, average/min/max intervals), type distribution, top 10 triggers, monthly timeline, days-between-events chart.

**Add:** form for logging a new event.

## Data model

Each event stores: date, label, type, triggers, features (motor and non-motor separately), duration, post-ictal effects, journal link, notes.

## Seizure types

Color-coded in the UI:

| Type | Color |
|---|---|
| Focal-aware | Cyan |
| Focal-impaired | Amber |
| Tonic-clonic | Red |
| Absence | Green |
| Myoclonic | -- |
| Near-miss | Slate |
| Unknown | Gray |

## Setup

```bash
npm install
npm run dev
```

That's it. No backend, no API, no accounts. Runs entirely offline.

## Stack

React 19, TypeScript, Vite 7, Tailwind CSS v4. localStorage persistence. ~1.9K lines.
