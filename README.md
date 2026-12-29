# History

A fast, dark, on-demand Chromium Manifest V3 override for `chrome://history/` — built to make weeks of scattered tabs, half-remembered searches, and rabbit holes actually scannable without background trackers, frameworks, or a build step.

Chrome's built-in history page is a flat list optimized for deleting one link at a time. **History** replaces it with a dense timeline, local session reconstruction, behavioral analytics, and optional natural-language recall — all running strictly when you open the tab.

![Compact history timeline with sticky day breaks and left timestamps](docs/screenshots/timeline.png)

---

## Default `chrome://history/` vs. History

| Capability | Default `chrome://history/` | History (`v1.0.0`) |
|---|---|---|
| **Timeline density** | Spacious cards, right-aligned metadata | Single-line **Compact** default (Comfortable & Spacious available), left or right timestamps |
| **Day breaks & scrolling** | Static headers, clunky pagination | Sticky fading calendar day breaks with smooth handover + `IntersectionObserver` infinite scroll |
| **Search & filtering** | Basic substring search | **Filter** panel (8 criteria), **Smart search** concept ranking, and **"What was I looking for?"** memory mode |
| **Date & time bounds** | Date-only or basic buckets | Presets + **Custom range** with optional **Specify time** (`date` ↔ `datetime-local`) across views & deletion |
| **Session context** | Flat chronological list | **Browsing flow** groups fan-out tabs and referrer chains locally, with **Open all** & **View trail** |
| **Analytics** | None | Local **Statistics** dashboard with **Compare** mode, co-occurrence graph, heatmaps, and click-to-filter |
| **Bulk management** | Slow per-item checkboxes | On-demand **Select** mode with date-level checkboxes, **Shift-click** ranges, exact-host **Delete site**, and range deletion |
| **Runtime footprint** | Built-in browser page | Zero background worker, zero content scripts, zero runtime dependencies |

---

## Features

### 1. Timeline built for scanning
- **Dense by default:** Single-line **Compact** rows with left timestamps (`Comfortable` and `Spacious` densities and right timestamps are one toggle away).
- **Sticky fading day breaks:** Calendar headers pin cleanly at `top: 0` with a translucent fade and smooth handover to the next day.
- **Fast navigation:** Autofocused search input (`/` shortcut from anywhere), native `/_favicon/` icons with graceful fallback, lazy per-page visit timestamps on expand, one-click **Copy URL**, and `IntersectionObserver` infinite scroll with subtle loading dots.
- **Resizable workspace:** Drag the sidebar divider (`170–300px`, keyboard-accessible via `←`/`→`) to fit your screen.

### 2. GUI Filters & precision time ranges
- One **Filter** button expands 8 practical filters without cluttering the search bar: **Site** (with autocomplete), **Topic**, **Time of day**, **Day type** (weekday/weekend), **Visit count**, **Page type** (search queries vs. regular pages), **Saved status**, and **Sort order**.
- **Custom range** includes an optional **Specify time** toggle (`date` ↔ `datetime-local`) across History/Sites/Saved, Statistics, and **Delete history**.

### 3. Browsing flow (calm by default)
![Browsing flow activity grouping with referrer trails and Tools menu](docs/screenshots/flow.png)

- **Local session & referrer reconstruction:** Groups related visits into readable activities instead of a flat timestamp stream. Fan-out tabs opened from the same search or page stay together, while noisy hub sites (YouTube, Reddit, X, GitHub, search engines) use tighter time gaps so unrelated browsing isn't glued together.
- **Quiet card actions:** Resume a session with **Open all** (bounded tab limits + confirmation threshold) or inspect multi-hop navigation with **View trail**.
- **On-demand `Tools ▾` menu:**
  - **Time-travel replay:** Animated SVG timeline player with scrubber, step controls, and `1×`/`2×`/`4×` playback.
  - **Find rabbit holes:** Extracts branching referrer trees (DAGs) to show where a single search spiraled.
  - **Describe activity with Groq** *(optional)*: Replaces local headings with concise 2–5 word labels (reversible via **Show local grouping**).
  - **Roast my day (Groq)** *(optional)*: A dry, deadpan one-sentence summary of the day, cached locally per day.

![Rabbit-hole referrer trail DAG visualizer](docs/screenshots/rabbit-hole.png)

### 4. Local Statistics & period comparison
![Statistics dashboard with Compare mode, site co-occurrence graph, and charts](docs/screenshots/stats.png)

- **Behavioral KPIs:** Tracks **Within-site continuity**, **Session revisits**, **Sites per session**, and **Page discovery**.
- **Compare mode:** Evaluates the current period against the immediately preceding equal window (DST-safe local calendar math and Feb 29 leap-year safe), rendering delta badges and prior-period bars.
- **Interactive charts:** SVG **Site co-occurrence graph** (hover/select nodes to inspect shared sessions and transitions), **Activity over time** with dashed average line, **Hourly rhythm**, **Weekly rhythm** heatmap, and 5 interactive SVG ring charts (**Session shape**, **Navigation rhythm**, **Page familiarity**, **Breadth of browsing**, **Session depth**).
- **Click-to-filter:** Clicking any site row, co-occurrence partner, topic, active day, or daily chart bar jumps straight into History with that filter applied.

### 5. Smart search & Memory mode
- **Smart search:** Ranks results by relevance using local token and concept expansion (e.g., searching `"coding"` surfaces related development terms and sites).
- **What was I looking for?:** Describe a vague memory like `"pasta video yesterday morning"` or `"that dark CSS grid post from last week"`. Local natural-language parsing extracts relative dates, weekdays, months, and time-of-day windows with **zero API key required**.
- **Optional Groq enrichment:** When configured, Groq suggests additional search keywords and likely domains, with inline **Retry** controls on rate limits or timeouts.

### 6. History management & backups
![Bulk select mode with date-break checkbox, range hint, and sticky bar](docs/screenshots/select.png)

- **Bulk Select mode:** Toggle **Select** to reveal checkboxes without rebuilding the list. Supports per-date checkboxes (including partial/indeterminate states), **Shift-click range selection**, and a sticky bulk action bar docked cleanly above sticky day breaks.
- **Targeted deletion:** Delete individual entries (or remove from **Saved** when in Saved view), delete an exact host from **Sites** without accidentally matching substrings (`x.com` will not match `notx.com`), or use **Delete history** in the sidebar to clear a preset or custom date/time range (with optional Saved pruning).
- **JSON Backup & restore:** Export or import `saved` pages and `settings` in Settings → General. Backups strictly exclude your Groq API key, model selection, and daily usage counter.

### 7. Unified Settings
Bottom-left **Settings** modal organized into 5 auto-saving tabs (`General`, `Browsing flow`, `Statistics`, `AI & Groq`, `Appearance`) with 5 accent presets (`Mint`, `Lavender`, `Sky`, `Amber`, `Monochrome`), 3 densities, left/right timestamp placement, `90%–110%` text scaling, reduce-motion toggle, **Reset section**, and **Reset all defaults**.

---

## Privacy & Architecture

History is intentionally small and easy to audit:

- **Zero background collection:** No `background` service worker, no content scripts, no alarms, and no telemetry. Nothing runs unless `history.html` is open.
- **Minimal permissions:** Requests only `history`, `storage`, and `favicon` in [`manifest.json`](manifest.json). Optional host access to `https://api.groq.com/*` is only used when you explicitly save a Groq API key.
- **Strict cloud boundary:** If you use optional Groq features, requests send only cleaned page titles, hostnames, minute-level timestamps, and adjacency flags — never full URLs, query strings, or page contents. Confirmations can be enforced before every Flow/Recap request (`confirmBeforeCloud`).
- **Testable separation of concerns:**
  - [`engine.js`](engine.js) — Pure, DOM-free analysis engine (`HistoryEngine`): natural-language date/time parsing, query scoring, flow grouping, rabbit-hole DAG extraction, site co-occurrence, period comparison, and settings/backup sanitization.
  - [`app.js`](app.js) — Browser orchestration, incremental rendering, SVG chart builders, modal management, and `chrome.*` API integration.
  - [`history.html`](history.html) & [`style.css`](style.css) — Semantic markup and themeable CSS tokens with zero external fonts or CDNs.

---

## Getting Started

### Load unpacked in Chromium (Chrome, Edge, Brave, Thorium)
1. Clone or download this repository.
2. Open `chrome://extensions/` (or `edge://extensions/`, `brave://extensions/`).
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the project root directory.
5. Open a new tab and visit `chrome://history/` (or press `Ctrl+H` / `Cmd+Y`).

### Optional: Configure Groq (free tier)
History works completely offline without an API key. To enable AI keyword expansion, Flow activity headings, or daily recaps:
1. Create a free API key at [console.groq.com](https://console.groq.com).
2. In History, open **Settings → AI & Groq** (or click **AI settings** from Smart search / Flow `Tools ▾`).
3. Paste your key (`gsk_…`) and click **Verify & save key**.

Your key is stored locally in `chrome.storage.local` and protected by a configurable local daily request cap (default: `50 / day`) with no paid fallback.

---

## Development & Verification

There is no build step or `node_modules` folder. All tests run on Node's built-in test runner (`node:test` and `node:assert/strict`) using synthetic history fixtures:

```bash
# Run unit & workspace integration tests (24 tests total)
npm test
# or directly:
node --test tests/*.test.cjs

# Run full verification (syntax check + tests)
npm run verify
# or directly:
node --check app.js && node --check engine.js && node --test tests/*.test.cjs
```

- [`tests/core.test.cjs`](tests/core.test.cjs) — 16 unit tests covering `HistoryEngine` algorithms (concept expansion, NLP date/time parsing, GUI filters, flow & fan-out grouping, rabbit-hole DAG depth rules, co-occurrence, DST/leap-year period comparisons, and backup sanitization).
- [`tests/workspace.test.cjs`](tests/workspace.test.cjs) — 8 integration tests running `engine.js` and `app.js` inside a `vm` sandbox with mocked `chrome.*` APIs to verify DOM/ID parity, history deletion, Saved isolation, statistics click-to-filter, Groq retry flows, and backup export/import security.
