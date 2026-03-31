# Recount

Personal data archaeology. Part of the [R-Suite](../) monorepo.

I have 31,000 files spanning 14 years: Reddit posts, Twitter threads, Discord logs, Spotify streams, journal entries, AI conversations. I could tell you roughly what I was doing in 2019. I could not tell you when I stopped posting daily, or whether the Spotify rabbit holes and the Reddit spirals happened at the same time, or what my actual peak-output hours have been across every platform simultaneously. Recount exists because I wanted to see that, and I did not want to hand 14 years of behavioral data to a server to find out.

## What it does

Upload your data exports. Get a dashboard. Everything runs in your browser; nothing leaves it.

52-week activity heatmap, monthly stacked area chart, hourly distribution, word frequency with stopwords excluded, per-platform deep stats, global overview across all loaded platforms at once. The dashboard synthesizes across sources so you can see, for instance, that your Discord activity spiked the same months your Twitter went quiet.

## Supported platforms

**Ready now:**
- Twitter (archive zip or folder)
- Reddit (CSV export)
- Spotify (streaming history JSON)
- Discord (messages.json)
- ChatGPT (conversations.json)
- Claude (conversations.json, tested against 23MB+ exports)
- Google Takeout (browser history)

**Infrastructure in place:**
- Amazon
- Tumblr

Auto-detection identifies the platform from file structure. You do not need to tell it what you are uploading.

## Privacy

No backend. No API calls. No telemetry. The parsers run in-browser; your data is processed locally and stays there. This is not a privacy policy, it is a description of the architecture: there is no server to send data to.

If you want to verify that, the source is ~4,000 lines of TypeScript across 9 parser modules and you can read all of it.

## Features

- 52-week activity heatmap (GitHub-style, per platform or global)
- Monthly timeline stacked area chart
- Peak hours analysis across your full dataset
- Word frequency (stopwords excluded)
- Per-platform deep stats: top artists, most-liked tweets, top subreddits, etc.
- Global overview: total data points, date range, most active day, most active platform
- TUI shell (`:` opens a command line)
- Themes: Default, Gruvbox, Dracula, Bloodmoon, Seraph
- Import/export of dashboard state

## Setup

```bash
npm install
npm run dev
```

That is all.

## Stack

React 19, TypeScript, Vite 7, Tailwind CSS v4, Recharts, PapaParse, JSZip. No backend, no database, no build-time secrets.
