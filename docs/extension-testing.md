# Chrome extension — load & test checklist

## Build & load

```bash
npm run build:extension     # outputs apps/extension/dist
```

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked** and choose `apps/extension/dist`
4. Copy the extension ID (optional: set `NEXT_PUBLIC_EXTENSION_ID` in `apps/web/.env.local` for a one-click popup link)

## Connect

1. Sign in to the web app (e.g. http://localhost:3000)
2. Open `/extension` and click **Generate connect code**
3. Open the extension popup, paste the code, click **Connect extension**
4. Confirm the popup shows your email and site status

## Manual test matrix

| Test | Steps | Expected |
|---|---|---|
| Popup status | Open popup on a non-LMS page | "Not an LMS page" |
| Popup status on LMS | Open popup on a Canvas/Blackboard/Moodle demo page | "Connected to <site>" (or "Paused" if toggled off) |
| Site toggle | Toggle "Enabled here" off | Selecting a question shows the paused message |
| Selection pill | Select or double-click text in a question | Visible "Explain with Adaptive Scholar" pill near selection |
| Solve | Click pill | Visible loading panel → result panel with badges, answer, steps, explanation, verification details |
| Practice mode | Set Practice Mode in popup, solve again | Answer hidden until "Reveal answer" |
| Not connected | Sign out (popup → Sign out), solve | Error: "Not connected…" |
| Bad connect code | Enter invalid code | Error message, code stays in field |
| API URL | Change Server & settings URL to deployed app URL | Permission prompt (if new origin) → saved |
| Context menu | Select text → right-click → "Explain with Adaptive Scholar" | Same solve flow |
| Side panel | Popup → Open side panel | Shows latest result; manual question box works |
| Sensitive fields | Ensure password/hidden inputs are not captured | Request payload contains only question text/options/images |
| No stealth | Inspect UI | Everything visible: pill, loading panel, result panel, "AI-generated" notice |

## Sandboxed LMS pages for testing

If you don't have live course access, install a Moodle or Canvas demo/test site, or construct a local test page that mimics a question container (e.g., a `form` with radio inputs and a `.question` class) — the generic adapter will work on any page with a supported host permission.

## Privacy review

- Content script only reads the nearest question container around the selection.
- `isSensitiveField` skips password/hidden/token/CC/SSN fields.
- Page URL stored without query strings or fragments.
- Token lives only in `chrome.storage.local`, attached only by the background service worker.
