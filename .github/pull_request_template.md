## Summary
Describe what changed and why.

## Checklist
- [ ] `npm run verify` passes (`node --check engine.js`, `node --check app.js`, and `node --test tests/*.test.cjs`)
- [ ] No extra browser permissions or host permissions added without clear justification
- [ ] No background service worker, content scripts, telemetry, or paid fallbacks introduced
- [ ] If default behavior or configurable options changed, `DEFAULT_SETTINGS`, `sanitizeSettings`, and `#settingsDialog` are kept in sync
- [ ] Screenshots attached for UI changes (using synthetic data only — no real browsing history or API keys)
- [ ] Manually checked in a Chromium-based browser (if applicable)
