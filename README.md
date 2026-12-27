# Adaptive Scholar

**Adaptive Scholar by Adaptive AI — an Adaptation Living LLC company**

**Production domain:** [adaptivescholar.app](https://adaptivescholar.app)

© 2026 Adaptation Living LLC. All rights reserved. Proprietary and confidential — see [LICENSE](LICENSE).

---

## What this is

Adaptive Scholar is an AI study companion that helps students understand and work through questions with step-by-step explanations. A **solver model** works the problem, then an **independent verifier model** re-solves it and checks factual claims against **live web sources** and **calculator checks** before the answer is shown.

It has three parts in one repository:

1. **Web app** (`apps/web`) — landing page, accounts, dashboard, study workspace, history, settings, legal pages, admin panel, and API.
2. **Chrome extension** (`apps/extension`) — popup, side panel, background worker, and content scripts for 20+ learning platforms.
3. **Shared package** (`packages/shared`) — types, validation schemas, branding, question types, and the runtime app configuration schema.

**Everything is free and ungated by default.** There are no paid tiers, trials, feature locks, or daily limits. The owner can optionally enable pricing/paywalls and limits from the Admin page at any time.

---

## How the intelligence works

```
Question (web app or Chrome extension)
        │
        ▼
POST /api/solve   (session cookie for web · Bearer token for extension)
        │
        ▼
1. Sanitize & validate input
2. SOLVER MODEL       → steps, answer, confidence, search queries, calculator checks
3. GROUNDING          → live web search (Tavily / Brave / DuckDuckGo / Wikipedia) + math checks
4. VERIFIER MODEL     → independently re-solves and checks factual claims
        │
        ├─ verified   → deliver with badge + sources
        ├─ corrected  → apply corrected answer, deliver with badge + sources
        ├─ rejected   → escalate to a stronger model, re-solve, re-verify once
        └─ unverified → deliver with clear warning and capped confidence
        │
        ▼
Final answer + steps + confidence + verification status + sources
```

- Provider: **Vercel AI Gateway** (OpenAI-compatible endpoint).
- Default models (all configurable from Admin or environment variables):
  - Solver: `google/gemini-3.5-flash-lite`
  - Verifier: `anthropic/claude-haiku-5.5` (different model family for an independent check)
  - Escalation: `google/gemini-3.8-flash`
- **No API key?** The app runs in a clearly labeled demo mode and never fabricates an answer.

---

## Quick start (local)

Requirements: Node 20+ (developed on Node 26), npm 10+.

```bash
npm install

# Local environment
cp .env.example apps/web/.env.local
# Edit apps/web/.env.local:
#   - AUTH_SECRET (e.g. `openssl rand -hex 32`)
#   - AI_GATEWAY_API_KEY (see below)
#   - NEXT_PUBLIC_APP_URL=http://localhost:3000 (for local development)

npm run dev          # http://localhost:3000
npm run build:extension   # builds apps/extension/dist
```

1. Open `http://localhost:3000/signup` and create an account.
   In local development the **first account becomes administrator** automatically.
2. Open `/admin` to control every setting of the app.
3. For hosted PostgreSQL, export the correct DATABASE_URL in a trusted operator shell. Independently verify ownership of both the email and user ID before running `npm run admin:promote -- you@example.com verified-user-id`. A production signup always starts as an ordinary user.

### AI provider key

1. Open the Vercel dashboard for the **Adaptive AI** team (`adaptation-living-llc`).
2. Go to **AI Gateway → API Keys → Create Key**.
3. Put it in `apps/web/.env.local`:
   ```env
   AI_GATEWAY_API_KEY=vck_...
   ```
4. Optional (recommended for stronger fact-checking): add `TAVILY_API_KEY` for web search. Without a key, search falls back to DuckDuckGo HTML then Wikipedia's search API.

### Chrome extension

1. Run `npm run build:extension` (outputs `apps/extension/dist`).
2. Open `chrome://extensions` → enable **Developer mode** → **Load unpacked** → select `apps/extension/dist`.
3. Copy the extension ID into `apps/web/.env.local` as `NEXT_PUBLIC_EXTENSION_ID=<id>` and restart the web app (optional — gives a one-click popup link).
4. In the web app open `/extension`, click **Generate connect code**, then open the extension popup, paste the code, and click **Connect extension**.
5. The extension's default server URL is `https://adaptivescholar.app`. For local development change it in the popup under **Server & settings** to `http://localhost:3000`.
6. Select or double-click a question on a supported platform (Canvas, Blackboard, Moodle, Brightspace, Schoology, ALEKS, DeltaMath, and more), then click **Explain with Adaptive Scholar**. A visible panel shows the verified, step-by-step answer.

---

## Admin page (`/admin`)

Signed-in administrators see an **Admin** link in the navigation. Every setting is editable there and stored at runtime (no restart needed):

- **Overview** — accounts, paid-plan users, total/today questions, verification %, average latency/confidence; quick switches for maintenance mode, verification, and the paywall.
- **Branding & content** — product name, platform name, company name, tagline, support email, footer note, announcement banner (message + optional link).
- **Access, pricing & paywall**
  - Access mode: **Free** (everything ungated), **Freemium** (free tier limits + upgrades), **Paid** (paid plan required).
  - Paywall master switch, **sensitivity slider (0–100%)**, enforcement **soft/hard**, upgrade/checkout URL, wall title/message/CTA/dismiss labels, upgrade banner message, optional trial days/questions.
  - **Free tier:** daily question limit (`-1` = unlimited), allowed study modes, images, follow-ups, history.
  - **Plans & pricing editor:** add/remove plans with price label and amount, billing interval, description, feature list, CTA label, checkout URL, badge, highlighted flag, active flag. Active plans are displayed on the landing page.
- **Intelligence & verification** — solver/verifier/escalation model IDs, temperature, max output tokens, minimum confidence threshold, verification on/off, strictness (relaxed/balanced/strict), search provider, max search queries, search results per query, max calculator checks, escalate-on-rejection, allow-unverified-delivery, show sources/confidence/model names, explanation detail, practice-mode hints, and custom solver/verifier system prompts.
- **Features & limits** — study modes, images, follow-ups, history saving, web workspace, extension connection, new sign-ups, max question characters, max answer choices, max images per question, max image MB, rate limit per minute.
- **Users & plans** — user table with role (user/admin), plan ID, plan status, expiry date, and solve count. Any user on an active non-`free` plan bypasses free-tier limits.
- **Advanced** — maintenance mode + message, reset all settings to defaults (everything free and ungated).

**Default state:** `access.mode = free`, paywall off, daily limit unlimited. Pricing and paywall rules only apply after the owner enables **Pricing & paywall** and switches to `freemium` or `paid`.

---

## Deploying to Vercel (adaptivescholar.app)

The repository is a standard Next.js app located in `apps/web`. Use the Vercel CLI or connect the GitHub repo `AdaptationLivingLLC/AdaptiveScholar.com` in the Vercel dashboard (team: **Adaptive AI** / `adaptation-living-llc`).

### CLI deploy

```bash
npx vercel login
npx vercel link --scope adaptation-living-llc
npx vercel --prod
```

Set these environment variables in Vercel (Project → Settings → Environment Variables):

| Variable | Value |
|---|---|
| `AUTH_SECRET` | long random string (`openssl rand -hex 32`) |
| `NEXT_PUBLIC_APP_URL` | `https://adaptivescholar.app` |
| `AI_GATEWAY_API_KEY` | Gateway key, or use Vercel runtime OIDC for the default endpoint |
| `AI_GATEWAY_BASE_URL` | `https://ai-gateway.vercel.sh/v1` |
| `AI_SOLVER_MODEL` | `google/gemini-3.5-flash-lite` |
| `AI_VERIFIER_MODEL` | `anthropic/claude-haiku-5.5` |
| `AI_ESCALATION_MODEL` | `google/gemini-3.8-flash` |
| `SEARCH_PROVIDER` | `auto` |
| `TAVILY_API_KEY` | optional (recommended) |
| `DATABASE_URL` | Neon PostgreSQL connection, required on Vercel |
| `TOKEN_HASH_PEPPER` | independent random secret for extension pairing |
| `GHL_CLIENT_ID` / `GHL_CLIENT_SECRET` | when registering the GoHighLevel app |

### Database note (important for production)

Local development without DATABASE_URL uses SQLite. Vercel requires DATABASE_URL for shared durable storage. On first use the app initializes a dedicated `adaptive_scholar` schema in Neon. The database role needs schema and table creation privileges. Existing SQLite rows are not imported. Back up and migrate any existing accounts separately before switching a populated instance. Keep development, preview and production databases separate.

Use `/api/ext/health` to confirm database availability and credential presence. Confirm real model generation separately. Issuing model requests may incur costs.

### Custom domain

The production domain is **`https://adaptivescholar.app`**. In Vercel → Project → Settings → Domains, add `adaptivescholar.app` (and `www.adaptivescholar.app` if desired), then create the DNS records Vercel shows at your domain registrar.

---

## GoHighLevel Marketplace

The draft integration is for a private pilot. Paid location access and single sign-on are still pending.

- OAuth install flow: `/api/ghl/oauth/start` → `/api/ghl/oauth/callback`
- Webhook receiver: `/api/ghl/webhook`
- Embedded Custom Page: `/embed/study`
- Public config: `/api/ghl/config`

Listing assets live in [`marketplace/`](marketplace/) and the full setup guide is in [`docs/ghl-marketplace.md`](docs/ghl-marketplace.md). All production URLs in the manifest point to `https://adaptivescholar.app`.

---

## Repository map

```
adaptive-scholar/
  apps/
    web/                 Next.js web app + API routes + AI pipeline + admin page
    extension/           Chrome Manifest V3 extension (popup, side panel, content scripts, icons)
  packages/
    shared/              Shared types, Zod schemas, branding, app config schema
  marketplace/           GoHighLevel Marketplace listing assets & manifest
  docs/                  Architecture, AI pipeline, GHL setup, extension testing
  scripts/               Helper scripts (set-admin.mjs)
  LICENSE                Proprietary license — Adaptation Living LLC
  .env.example           All environment variables
  README.md
```

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the web app at http://localhost:3000 |
| `npm run build` | Production build of the web app |
| `npm run start` | Start the production web app |
| `npm run build:extension` | Build the Chrome extension into `apps/extension/dist` |
| `npm test` | Run unit tests (web + extension) |
| `npm run typecheck` | TypeScript checks (web + extension) |
| `npm run admin:promote -- email` | Promote an existing account to administrator |

## Brand palette

Adaptive AI / Adaptation Living LLC palette: navy `#0B1D3A`, sky `#38BDF8`, blue `#2563EB` / `#60A5FA`, crimson `#BF0A30`, gold `#D4AF37`. The product mark is the Adaptive AI "A" with a red gradient (web: `apps/web/src/components/Logo.tsx` and `apps/web/src/app/icon.svg`; extension: `apps/extension/assets/icon.svg`).

## Safety & acceptable use

Adaptive Scholar is a **visible, user-initiated study tool**. It contains no stealth, invisible, or anti-detection modes, no proctoring/screenshare evasion, and no covert exam or interview assistance. Every answer is labeled “AI-generated — verify before submitting.” See the `/academic-integrity` page in the app.

## Ownership

Adaptive Scholar is a product of Adaptive AI, an Adaptation Living LLC company. All code, branding, and documentation in this repository are the property of **Adaptation Living LLC**. See [LICENSE](LICENSE).
