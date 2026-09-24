# Shared terminal UI

`TuiShell.tsx`, `themes.ts`, and `project.css` are the canonical interface for the five website tools in this repository and FlowSheet. Run `node shared/sync.mjs ../flowsheet` after editing them. Generated copies are committed so each app builds independently.

The site supplies the common `/fonts/JetBrainsMono-*.woff2` files. Local standalone previews fall back to the system monospace font if those files are unavailable. The shell shares the website's eight themes under the website's names (light, dark, bromber, gruvbox, mgpi, pgmi, ipmg, gmpi) and its saved preference, in both directions. It defaults to light. Old names still resolve: `default` and `belladonna-light` to light, `belladonna` to dark, `dracula` to mgpi, `bloodmoon` to pgmi, `seraph` to ipmg. Each theme shows a small mark in the status line taken from its ornament on the website.

The command prompt folds its transcript when focus leaves the footer; history and unfinished input remain intact. Normal Tab navigation remains available to form controls and editors. F6/Shift+F6 selects panes, and the theme, project, and help menus use native dialogs.

`theme bromber` selects Brómber: dark timber, parchment text, woad blue, bramble green, brass and ember accents; `brombr` and `brómber` are command aliases.

The website repository's `npm run build:projects` rebuilds and installs all six apps. Its `tests/projects.browser.cjs` checks synthetic imports, edits, analysis, persistence, timers, exports, themes, and responsive layouts in isolated browser contexts.
