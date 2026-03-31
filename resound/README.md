# Resound

Paste a poem. Get its skeleton back.

Resound is a prosody analyzer: it reads a poem and tells you the stress pattern of every line, the meter, the rhyme scheme, the form, and the sound devices. ARPAbet phoneme data from the CMU Pronouncing Dictionary (100K+ entries) does the heavy lifting. No API calls, no backend, no internet required. The dictionary loads at runtime; everything else runs in the browser.

Part of the [R-Suite](../) monorepo.

## What it does

**Scansion.** Every syllable gets marked stressed (`/`) or unstressed (`u`) using ARPAbet stress values from the CMU dict. Lines render as metrical skeletons.

**Meter detection.** Foot pattern analysis across the full classical inventory, iambic through spondaic, monometer through octameter, with valid substitution support and a pentameter-frequency bonus baked in.

**Form identification.** Sonnet, villanelle, sestina, pantoum, ghazal, haiku, limerick, blank verse, free verse. Detection runs on line count, rhyme scheme, syllabics, and refrain structure.

**Rhyme scheme.** Standard letter notation. End rhymes only; it does not try to call slant rhyme.

**Sound devices.** Alliteration, assonance, consonance, flagged by line.

**Line-level analysis.** Syllable counts, enjambment, caesura, masculine/feminine/triple endings.

## Setup

```bash
npm install
npm run dev
```

That's it. No environment variables, no API keys, no config.

## Interface

Keyboard-first. `:` opens the CLI, `?` opens help, `t` cycles themes, `Tab` cycles panes, `j`/`k` scroll. Preloaded examples include Shakespeare's Sonnet 18, Poe's "The Raven," a haiku, and a limerick, if you want to see what the output looks like before you paste anything.

## Stack

React 19, TypeScript, Vite 7, Tailwind CSS v4. The prosody engine is a ~1,100-line TypeScript port of a Python analyzer. Total codebase is ~3.4K lines.

## Caveats

The CMU dict covers 100K+ words but it does not cover everything. Proper nouns, neologisms, and non-English words will fall back to a heuristic stress model, which is less accurate. The meter detector makes probabilistic calls; it will be wrong on heavily substituted or deliberately irregular verse, which is fine, because so are humans.

Resound tells you what the poem is doing structurally. Whether that structure is working is your problem.
