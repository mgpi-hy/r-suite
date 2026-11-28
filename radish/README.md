# Radish

Etymology visualizer and morpheme puzzle game. Part of the [R-Suite](../) monorepo.

## What it does

Search a word. Radish pulls its etymology from Wiktionary, traces the lineage back through language families (Latin, Greek, Old English, Proto-Germanic, PIE, and further), and renders the result as a force-directed graph. Nodes are color-coded by language family, 50+ families total. Click a node to see ancestor chains, cognates, and morpheme breakdown.

Also ships a morpheme puzzle game where you combine morphemes to build words. 100+ puzzles, 20-puzzle campaign. Morpheme evaluation runs locally in the browser.

Neither etymology lookup nor the game requires an API key. Etymology lookup uses Wiktionary; the game runs locally.

## Setup

```bash
npm install
npm run dev
```

No API key is required.

## Features

- Force-directed etymology graph with 50+ language family colors
- Ancestor chains, cognates, and morpheme breakdown per node
- Morpheme puzzle game: 100+ puzzles, 20-puzzle campaign
- Theme picker
- Keyboard shortcuts: `1`/`2` to switch views, `:` for CLI, `?` for help

## Stack

React 19, TypeScript, Vite 7, Tailwind CSS v4, D3.js (graph), Wiktionary API (etymology data). ~5K lines, client-side except Wiktionary lookups.
