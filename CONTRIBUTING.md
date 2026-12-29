# Contributing

Thanks for taking a look at **History**. This is a lightweight, zero-dependency, no-build-step Chromium Manifest V3 extension tested with Node built-ins.

## Local setup

1. Open `chrome://extensions/` in a Chromium-based browser.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select this repository folder.
4. After making changes, click **Reload** on the extension card and reopen `chrome://history/`.

No `npm install` or build step is required.

## Verification

Requires Node.js 20+. Run:

```sh
npm run verify
```

This runs:
- `node --check engine.js && node --check app.js`
- `node --test tests/*.test.cjs`

Use synthetic fixtures when adding tests or taking screenshots—never commit real browsing history or API keys.

## Architecture overview

- **`engine.js`** — Pure, DOM-free logic (search normalization/ranking, date/period helpers, local grouping, statistics, `DEFAULT_SETTINGS`, `sanitizeSettings`, `sanitizeSaved`, and `parseBackupPayload`). Directly tested by Node.
- **`app.js`** — Browser API and DOM orchestration (`chrome.history`, `chrome.storage.local`, optional Groq requests, views, dialogs, rendering, and event handling).
- **`history.html` & `style.css`** — Markup, modal dialogs (including `#settingsDialog`), and dark styling for the history override page.
- **`tests/*.test.cjs`** — Unit tests using `node:test` and `node:assert`.

## Project boundaries

To keep the extension fast, private, and maintainable:
- **No background service worker, content scripts, or passive collection** — everything runs on demand when `chrome://history/` is open.
- **No telemetry, analytics, or tracking.**
- **No paid fallbacks, subscriptions, or local AI model bundles** — Groq support is optional and uses a user-supplied free-tier key.
- **Minimal permissions** — avoid adding permissions or host access in `manifest.json` without clear justification.
- **Keep defaults synchronized** — whenever changing default behavior or adding configurable options, update `DEFAULT_SETTINGS`, `sanitizeSettings` in `engine.js`, and the corresponding controls in `#settingsDialog` so **Reset all defaults** stays accurate.
