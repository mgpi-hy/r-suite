# Radish

Etymology visualizer and morpheme puzzle game. Part of the [R-Suite](../) monorepo.

## What it does

Search a word. Radish pulls its etymology from Wiktionary, traces the lineage back through language families (Latin, Greek, Old English, Proto-Germanic, PIE, and further), and renders the result as a force-directed graph. Nodes are color-coded by language family, 50+ families total. Click a node to see ancestor chains, cognates, and morpheme breakdown.

Also ships Root Forge: a morpheme puzzle game where you combine morphemes to build words. 100+ puzzles, 20-puzzle campaign. Claude API handles morpheme analysis.

Etymology lookup works without an API key. Root Forge needs one.

## Setup

```bash
npm install
npm run dev
```

Add a `.env` file:

```
VITE_ANTHROPIC_API_KEY=your_key_here
```

The key is only needed for Root Forge. Etymology graph works without it.

## Features

- Force-directed etymology graph with 50+ language family colors
- Ancestor chains, cognates, and morpheme breakdown per node
- Root Forge: 100+ morpheme puzzles, 20-puzzle campaign
- Theme picker
- Keyboard shortcuts: `1`/`2` to switch views, `:` for CLI, `?` for help

## Stack

React 19, TypeScript, Vite 7, Tailwind CSS v4, D3.js (graph), Wiktionary API (etymology data), Claude API (morpheme analysis). ~5K lines, client-side except API calls.
