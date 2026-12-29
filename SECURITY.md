# Security & Privacy Policy

**History** is designed to stay local-first and on demand.

## Local-only by default

- No background service worker, no content scripts, and no passive history collection.
- All timeline views, filtering, local Smart search, local Browsing flow grouping, statistics, and saved pages run entirely in the browser on `chrome://history/`.
- No telemetry, analytics, ads, or third-party trackers.

## Permissions

Declared in `manifest.json`:

| Permission | Purpose |
| --- | --- |
| `history` | Read, search, and delete browser history entries when requested. |
| `storage` | Persist local extension data (`saved`, `settings`, `aiConfig`, `groqKey`, `groqModel`, `groqUsage`) in `chrome.storage.local`. |
| `favicon` | Render native browser site icons via `/_favicon/` without fetching remote icon services. |
| `https://api.groq.com/*` | Optional host permission used only when you save a Groq API key and trigger an AI action. |

## Optional Groq integration

Groq features are off until you save your own API key in **AI settings** (stored locally in `chrome.storage.local`). Requests are made only on explicit user action with a conservative local daily counter (`groqUsage`).

- **What may be sent:**
  - **Smart search / Memory mode:** the query you typed.
  - **Browsing flow grouping:** cleaned page titles (truncated), hostnames, minute-level timestamps, and a boolean `fromPrev` adjacency flag.
  - **Roast my day:** the selected date plus a sampled list of cleaned page titles (truncated), hostnames, and minute-level timestamps.
- **What is never sent:**
  - Full URLs (paths, query strings, fragments).
  - Page contents, cookies, form data, or passwords.
  - Unrequested background uploads.

## Backups

Exporting a backup from **Settings → General** writes a JSON file containing only `version`, `exportedAt`, `saved`, and `settings`. It explicitly **excludes** `groqKey`, `groqModel`, `aiConfig`, and `groqUsage`. Imports are validated with `parseBackupPayload()` and require confirmation before restoring.

## Reporting a security or privacy issue

Please do **not** open a public issue containing browsing history, personal URLs, screenshots of real activity, or API keys.

If this repository has GitHub **Private vulnerability reporting** enabled, use **Security → Report a vulnerability**. Otherwise, open a minimal issue asking for a private contact channel without posting sensitive details.
