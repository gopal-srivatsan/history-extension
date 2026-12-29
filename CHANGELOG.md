# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-29

Initial public release of **History**, a lightweight Chromium Manifest V3 override for `chrome://history/`.

### Added
- **Timeline, Sites & Saved views:** Single-line Compact density default (with Comfortable and Spacious options), left or right timestamps, sticky fading calendar day breaks with smooth handover, autofocused search (`/` shortcut), native `/_favicon/` site icons, lazy visit timestamps per entry, one-click Copy URL, `IntersectionObserver` infinite scroll, and a draggable `170–300px` sidebar.
- **GUI Filters & precision time ranges:** Collapsible 8-field **Filter** panel (site with autocomplete, topic, time of day, weekday/weekend, visit count, search vs. regular pages, saved status, sort order) and **Custom range** with an optional **Specify time** toggle (`date` ↔ `datetime-local`) across History/Sites/Saved, Statistics, and **Delete history**.
- **Smart search & Memory mode:** Local concept-expanded relevance ranking plus **"What was I looking for?"** natural-language date/time parsing (e.g., *"pasta video yesterday morning"*), with optional Groq keyword/domain enrichment and inline **Retry** for transient errors.
- **Browsing flow & visual tools:** Local session and referrer reconstruction that preserves fan-out tabs while guarding hub sites against over-grouping, per-card **Open all** and **View trail** actions, **Time-travel replay** (animated SVG timeline player), **Find rabbit holes** (branching referrer DAG visualizer), and optional Groq **Describe activity with Groq** (reversible) and **Roast my day (Groq)**.
- **Local Statistics & Compare mode:** Four behavioral KPI cards, **Compare** mode against the previous equal period (DST and leap-year safe), interactive SVG **Site co-occurrence graph**, daily chart with average line and prior-period bars, 24-hour rhythm chart, weekly heatmap, 5 interactive SVG ring charts, collapsible full details, and click-to-filter navigation into History.
- **History management & JSON backups:** On-demand **Select** mode with date-level checkboxes, **Shift-click** range selection, sticky bulk action bar, single-entry delete, exact-host **Delete site**, sidebar **Delete history** range modal (with optional Saved pruning), and JSON **Backup & restore** for saved pages and settings.
- **Unified Settings:** Auto-saving 5-tab modal (`General`, `Browsing flow`, `Statistics`, `AI & Groq`, `Appearance`) with 5 accent presets, text scaling, reduce-motion support, **Reset section**, and **Reset all defaults**.

### Privacy & Architecture
- Manifest V3 extension with zero background service worker, zero content scripts, zero telemetry, and zero build dependencies.
- Pure analysis engine (`engine.js`) decoupled from browser/UI orchestration (`app.js`).
- Minimal permissions (`history`, `storage`, `favicon`) with optional `https://api.groq.com/*` access only when a user provides their own free-tier Groq key; cloud requests send only cleaned titles, hostnames, minute-level timestamps, and adjacency flags, and JSON backups strictly exclude Groq credentials and usage state.

### Verification
- 16 unit tests in `tests/core.test.cjs` covering `HistoryEngine` algorithms, filters, NLP date/time parsing, and backup sanitization.
- 8 workspace integration tests in `tests/workspace.test.cjs` covering DOM/HTML ID parity, mocked `chrome.*` history mutations, Saved isolation, statistics click-to-filter, Groq error retries, and credential-free backups.
