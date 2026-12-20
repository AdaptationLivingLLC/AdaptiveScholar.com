# Architecture

## Overview

| Layer | Technology | Location |
|---|---|---|
| Web app + API | Next.js 16 (App Router), React 19, TypeScript, custom CSS design tokens | `apps/web` |
| AI pipeline | OpenAI-compatible Vercel AI Gateway client, search + math verification, verifier loop | `apps/web/src/lib/ai` |
| Database | SQLite via better-sqlite3 (swap for Turso/Neon in production) | `apps/web/src/lib/db.ts` |
| Auth | Email/password (scrypt) + JWT session cookie (`jose`); extension Bearer tokens (hashed) | `apps/web/src/lib/auth.ts`, `tokens.ts` |
| Chrome extension | Manifest V3, TypeScript bundled with esbuild; popup, side panel, service worker, content script + adapters | `apps/extension` |
| Shared contracts | Zod schemas, types, question-type constants, branding | `packages/shared` |
| GHL Marketplace | OAuth start/callback, webhook receiver, embedded `/embed/study` page | `apps/web/src/app/api/ghl`, `embed/study` |

## API endpoints

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/api/auth/signup` | — | Create account + session cookie |
| POST | `/api/auth/login` | — | Sign in |
| POST | `/api/auth/logout` | cookie | Sign out |
| GET | `/api/auth/me` | cookie | Current user |
| POST | `/api/solve` | cookie or Bearer | Run solver → verifier pipeline; save history |
| POST | `/api/solve/follow-up` | cookie or Bearer | Follow-up grounded in a prior solve |
| GET/DELETE | `/api/history` | cookie or Bearer | List / clear saved solves |
| GET/PATCH/DELETE | `/api/history/[id]` | cookie or Bearer | Read / favorite / delete a solve |
| GET/PATCH | `/api/settings` | cookie or Bearer | Profile + preferences |
| DELETE | `/api/account` | cookie | Delete account + data |
| POST | `/api/extension/token` | cookie | Create one-time 15-min connect code |
| POST | `/api/extension/token/exchange` | connect code | Exchange for extension Bearer token |
| GET | `/api/ext/validate` | Bearer | Validate token |
| POST | `/api/ext/revoke` | Bearer | Revoke token |
| GET | `/api/ext/health` | — | Health check |
| GET | `/api/ghl/oauth/start` | — | Start HighLevel OAuth install |
| GET | `/api/ghl/oauth/callback` | state cookie | Exchange code, store installation |
| POST | `/api/ghl/webhook` | — | HighLevel install/uninstall events |
| GET | `/api/ghl/config` | — | Public config for the marketplace setup |

## Extension message flow

```
content script                     background service worker              web API
─────────────                      ─────────────────────────              ───────
selection → "Explain" pill
extract QuestionContext
chrome.runtime.sendMessage  ────▶  AS_SOLVE
  {type:"AS_SOLVE", payload}       attaches Bearer token             ────▶ POST /api/solve
                                                                          solver → grounding → verifier
                                                                     ◀──── SolveResult
                                    stores lastResult
                                    broadcasts AS_SOLVE_RESULT  ───▶ side panel
  ◀──── sendResponse({ok, data})    (popup state: AS_GET_STATE, AS_CONNECT, AS_SET_MODE, AS_TOGGLE_SITE, AS_LOGOUT)
```

- The content script never sees the raw token; only the background worker calls the API.
- All actions are visible: a floating pill button near the selection, a visible loading panel, and a visible result panel.
- Captured content is limited to the question container; sensitive input fields (password/hidden/token/CC/SSN) are skipped.

## Database tables

`users`, `extension_connect_codes`, `extension_tokens`, `solves`, `solve_followups`, `solve_feedback`, `ghl_installations`.
See `apps/web/src/lib/db.ts` for the full schema.
