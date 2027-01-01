# History

A fast, dark, on-demand Chromium Manifest V3 override for `chrome://history/` — turning flat chronological URL logs into a scannable timeline, local session reconstruction, behavioral analytics, and natural-language recall with zero background worker, zero framework, and zero build step.

`Manifest V3 (v1.0.0)` · `225 KB core` · `Zero runtime deps` · `24 tests (Node 20 & 22 CI)` · `MIT`

![Interactive walkthrough of History: timeline, filters, bulk select, browsing flow, rabbit holes, and statistics](docs/screenshots/demo.gif)

---

## Default `chrome://history/` vs. History

| Capability | Default `chrome://history/` | History (`v1.0.0`) |
|---|---|---|
| **Timeline density** | Spacious cards, right metadata | Single-line **Compact** default (`Comfortable` / `Spacious` available), left or right timestamps |
| **Day breaks & scroll** | Static headers, pagination | Sticky fading calendar day breaks with smooth handover + `IntersectionObserver` infinite scroll |
| **Search & filtering** | Basic substring match | **Filter** panel (8 criteria), **Smart search** concept ranking, **"What was I looking for?"** memory mode |
| **Time bounds** | Date-only or coarse buckets | Presets + **Custom range** with **Specify time** (`date` ↔ `datetime-local`) across views & deletion |
| **Session context** | Flat chronological list | **Browsing flow** groups fan-out tabs & referrer chains locally, with **Open all** & **View trail** |
| **Analytics** | None | Local **Statistics** dashboard with **Compare** mode, SVG co-occurrence graph, heatmaps & click-to-filter |
| **Bulk management** | Slow per-item checkboxes | On-demand **Select** mode (date checkboxes + **Shift-click** ranges), exact-host **Delete site**, range clear |
| **Runtime footprint** | Built-in browser page | `225 KB` uncompressed (`engine.js`, `app.js`, `history.html`, `style.css`, manifest & icon), zero worker |

---

## Architecture

Pure analysis logic lives in [`engine.js`](engine.js) (`HistoryEngine`, 892 lines / 41 KB) with zero DOM or browser API dependencies, so unit tests import and run it directly in Node. [`app.js`](app.js) (2,655 lines / 120 KB) handles `chrome.*` APIs, bounded concurrency, SVG charts, and [`history.html`](history.html) / [`style.css`](style.css) (288 + 469 lines / 28 + 36 KB).

```mermaid
flowchart LR
  UI["history.html / style.css (28 KB + 36 KB)"] <--> App["app.js (120 KB orchestration & SVG)"]
  App <--> Engine["engine.js (41 KB pure HistoryEngine)"]
  App <--> Chrome["chrome.history / chrome.storage"]
  App -. "optional, on-demand (user key)" .-> Groq["api.groq.com"]
  Tests["tests/ (16 unit + 8 VM integration)"] --> Engine
  Tests -. "mocked chrome.* & DOM" .-> App
```

| Module | Size | Responsibility |
|---|---|---|
| [`engine.js`](engine.js) | 892 lines / 41 KB | Pure `HistoryEngine`: NLP parsing, concept expansion, flow & rabbit-hole DAGs, stats, period comparison, backup sanitization |
| [`app.js`](app.js) | 2,655 lines / 120 KB | `chrome.*` APIs, parallel workers, LRU cache, `IntersectionObserver` rendering, SVG charts, Groq client |
| [`history.html`](history.html) | 288 lines / 28 KB | Semantic override page shell, filter/bulk bars, and 5-tab settings modal |
| [`style.css`](style.css) | 469 lines / 36 KB | Dark theme tokens, 5 accent presets, sticky fading day breaks, and responsive layouts |

---

## Highlights

### 1. Timeline & 8-Criteria Filtering
![Compact history timeline with sticky day breaks and left timestamps](docs/screenshots/timeline.png)

- **Dense scanning:** Single-line **Compact** rows with left timestamps by default (`Comfortable` and `Spacious` densities and right timestamps are one toggle away).
- **Sticky day breaks & navigation:** Calendar headers pin at `top: 0` with a translucent fade, paired with autofocused search (`/` shortcut), native `/_favicon/` icons, lazy per-page visit timestamps, **Copy URL**, and a keyboard-accessible resizable sidebar (`170–300px`).
- **8-criteria Filter panel:** Expands on demand for **Site** (autocomplete), **Topic**, **Time of day**, **Day type**, **Visit count**, **Page type**, **Saved status**, and **Sort order**.
- **Precision time ranges:** Presets plus **Custom range** with **Specify time** (`date` ↔ `datetime-local`) across History, Sites, Saved, Statistics, and **Delete history**.

### 2. Browsing Flow, Time-Travel Replay & Rabbit Holes
![Browsing flow activity grouping with referrer trails and Tools menu](docs/screenshots/flow.png)

- **Local session reconstruction:** Groups fan-out tabs and referrer chains into activity cards with **Open all** (bounded tab limits + confirmation threshold) and **View trail**.
- **Time-travel replay (`Tools ▾`):** Animated SVG timeline player stepping through a day's visits with scrubber, step controls, and `1×`/`2×`/`4×` playback:

![Animated Time-travel replay SVG player stepping through a day's visits](docs/screenshots/replay.gif)

- **Rabbit holes (`Tools ▾`):** Extracts branching referrer DAGs (`findRabbitHoles`) to show where a single search spiraled:

![Rabbit-hole referrer trail DAG visualizer](docs/screenshots/rabbit-hole.png)

- **Optional Groq flow tools (`Tools ▾`):** **Describe activity with Groq** replaces local headings with 2–5 word labels (reversible via **Show local grouping**); **Roast my day** generates a dry one-sentence summary cached locally per day.

### 3. Local Statistics & Period Comparison
![Statistics dashboard with Compare mode, site co-occurrence graph, and charts](docs/screenshots/stats.png)

- **Behavioral KPIs:** Tracks **Within-site continuity**, **Session revisits**, **Sites per session**, and **Page discovery**.
- **Compare mode:** Evaluates the active range against the immediately preceding equal window with delta badges and prior-period bars.
- **Interactive SVG charts:** Includes **Site co-occurrence graph**, **Activity over time** with dashed average line, **Hourly rhythm**, **Weekly rhythm** heatmap, and 5 interactive ring charts (**Session shape**, **Navigation rhythm**, **Page familiarity**, **Breadth of browsing**, **Session depth**).
- **Click-to-filter:** Clicking any site row, co-occurrence partner, topic, active day, or daily bar jumps straight into History with that filter applied.

### 4. Smart Search & Memory Mode
- **Smart search:** Ranks results by relevance using local token and concept expansion (e.g., searching `"coding"` surfaces related development terms and sites).
- **What was I looking for?:** Describe a vague memory like `"pasta video yesterday morning"` or `"that dark CSS grid post from last week"`. Local parsing extracts relative dates, weekdays, months, and time-of-day windows with **zero API key required**.
- **Optional Groq enrichment:** When configured, Groq suggests extra search terms and likely domains, with inline **Retry** controls on rate limits or timeouts.

### 5. Bulk Select, Deletion & Backups
![Bulk select mode with date-break checkbox, range hint, and sticky bar](docs/screenshots/select.png)

- **On-demand Select mode:** Toggle **Select** to reveal checkboxes without rebuilding DOM rows — supporting per-date checkboxes (including indeterminate states), **Shift-click** ranges, and a sticky bulk action bar.
- **Targeted deletion:** Delete individual entries (or remove from **Saved** when in Saved view), delete an exact host from **Sites**, or use **Delete history** in the sidebar to clear a preset or custom date/time range (with optional Saved pruning).
- **JSON Backup & restore:** Export or import `saved` pages and `settings` under **Settings → General**.

### 6. Unified Settings
Bottom-left **Settings** opens 5 auto-saving tabs (`General`, `Browsing flow`, `Statistics`, `AI & Groq`, `Appearance`) with 5 accent presets (`Mint`, `Lavender`, `Sky`, `Amber`, `Monochrome`), 3 densities, left/right timestamps, `90%–110%` text scaling, reduce-motion toggle, **Reset section**, and **Reset all defaults**.

---

## Engineering Decisions & Tradeoffs

### Edge Cases Solved
- **Hub-site over-grouping (`engine.js`):** High-traffic hubs (YouTube, Reddit, X, GitHub, search engines) use a tighter `hubGapMinutes` (`8m` default vs. `30m` session gap) and require 2 non-generic path segments in `pathPrefix()` so unrelated videos or threads do not collapse into one card.
- **Exact-host deletion (`app.js`):** `chrome.history.search({ text: host })` performs substring matching, so **Delete site** post-filters `C.host(u) === host` so deleting `x.com` never deletes `notx.com`.
- **DST & leap-year safe comparisons (`engine.js` / `app.js`):** `previousPeriod()` uses local calendar math (`shiftDay`) and clamps Feb 29 when stepping into non-leap years; `buildDailyCard()` aligns prior-period days index-for-index without collapsing zero-visit days.
- **Branching referrer DAGs (`findRabbitHoles`):** Reconstructs trees from `visitId`/`referringVisitId`, tracks longest path depth, and strictly enforces `minDepth` (excluding 1-hop fan-outs when `minDepth >= 2`).
- **Offline NLP parsing (`parseNaturalQuery`):** Local regex extracts relative dates, weekdays, months, and time-of-day windows with zero API key, resolving date/time-only queries (*"yesterday morning"*) directly instead of searching page titles for `"yesterday"`.

### Concurrency & Groq Resilience
- **Bounded workers & LRU cache (`app.js`):** Range analysis scans up to `MAX_URLS = 30,000` URLs and fans out `chrome.history.getVisits` across **12 parallel workers** up to `MAX_VISITS = 300,000` (reporting partial results explicitly if hit); `deleteUrls` bounds `chrome.history.deleteUrl` to **8 parallel workers**.
- **LRU query cache:** `MAX_CACHE = 100` `Map` (delete and re-insert on hit) caches Groq expansions per session.
- **Resilient `callGroq` pipeline (`app.js`):** Handles reasoning models (`openai/gpt-oss-20b` preferred, `reasoning_effort: "low"`, `reasoning_format: "parsed"`, `response_format: { type: "json_object" }`), performs a single HTTP `400` retry without strict format flags, spares aborts from `dailyCloudLimit` (`50/day` default), surfaces inline retry on rate limits/timeouts, and falls back cleanly offline.

### Intentional Platform Tradeoffs
- **Range scan vs. Chrome's index:** `chrome.history.search` indexes `lastVisitTime` (not every historical visit), so range analysis collects matching URLs first and fans out to `getVisits` within `MAX_URLS`/`MAX_VISITS` caps.
- **No DOM virtualization:** Timeline rendering uses `IntersectionObserver` incremental batches and lazy `<details>` visit lists — simple and fast for typical personal histories, bounded by explicit scan caps.
- **Zero background indexer:** Analytics and session grouping run strictly on demand when opened, trading precomputed indexes for zero idle memory/CPU overhead; optional free-tier Flow AI caps cloud labeling at the latest `aiFlowMaxVisits` (`160`) visits in batches of `aiFlowBatchSize` (`40`), with no paid fallback.

---

## Privacy Model

- **Minimal permissions:** [`manifest.json`](manifest.json) requests only `history`, `storage`, and `favicon`; host access to `https://api.groq.com/*` is used only when you save your own free-tier Groq key.
- **Zero background surface:** No background service worker, no content scripts, no alarms, and no telemetry.
- **Strict cloud boundary:** Optional Flow and Recap calls send only cleaned page titles, hostnames, minute-level timestamps, and adjacency flags — never full URLs, query strings, or page contents.
- **Secret-safe backups:** JSON exports cover `saved` and `settings` while strictly excluding `groqKey`, `groqModel`, `aiConfig`, and `groqUsage` (verified in unit and integration tests).

---

## Quick Start & Tests

### Load unpacked in Chromium (Chrome, Edge, Brave, Thorium)
1. Clone or download this repository.
2. Open `chrome://extensions/` (or `edge://extensions/`, `brave://extensions/`) and enable **Developer mode**.
3. Click **Load unpacked** and select the project root directory.
4. Open `chrome://history/` (`Ctrl+H` / `Cmd+Y`).

### Optional: Configure Groq (free tier)
History works completely offline without an API key. To enable AI keyword expansion, Flow activity headings, or daily recaps, create a free key at [console.groq.com](https://console.groq.com), open **Settings → AI & Groq**, paste your key (`gsk_…`), and click **Verify & save key**.

### Verification & CI
```bash
# Run unit & VM integration tests (24 tests total)
npm test       # node --test tests/*.test.cjs

# Run full verification (syntax check + tests)
npm run verify # node --check engine.js && node --check app.js && node --test tests/*.test.cjs
```

- [`tests/core.test.cjs`](tests/core.test.cjs) — **16 unit tests** for `HistoryEngine` (concept expansion, NLP date/time parsing, GUI filters, flow & fan-out grouping, hub-site gaps, rabbit-hole DAG depth rules, co-occurrence, DST/leap-year comparisons, and backup sanitization).
- [`tests/workspace.test.cjs`](tests/workspace.test.cjs) — **8 VM-sandboxed integration tests** running `engine.js` and `app.js` against mocked `chrome.*` APIs and HTML/JS ID parity checks (deletion, Saved isolation, click-to-filter, Groq retry flows, and backup export safety).
- **GitHub Actions CI (`.github/workflows/ci.yml`):** Runs on **Node 20 & 22** (`node --check`, MV3 `manifest.json` validation, and `node --test tests/*.test.cjs`).
