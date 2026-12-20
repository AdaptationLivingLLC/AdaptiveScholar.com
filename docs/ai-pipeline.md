# AI pipeline — solver + independent fact-checking agent

## Goals

1. **Cheap but strong solver** — a fast, low-cost multimodal model does the first pass.
2. **Reality-grounded delivery** — answers are not delivered as soon as the solver finishes. A second, independent verifier model checks the work.
3. **Deterministic tools where possible** — numeric claims are checked with a calculator engine; real-world facts are checked against live web search snippets.
4. **Fail loudly, not confidently** — if the verifier cannot confirm an answer, the response is labeled `unverified` (or `rejected`) with capped confidence.

## Flow (see `apps/web/src/lib/ai/pipeline.ts`)

1. **Normalize & sanitize** (`SolveInputSchema`): trim/limit text, options, images, math, code, strip query strings from `pageUrl`.
2. **Solver** (`AI_SOLVER_MODEL`, default `google/gemini-3.5-flash-lite`):
   - System prompt: `SOLVER_SYSTEM_PROMPT` in `prompts.ts`
   - Returns structured JSON: `subject`, `questionType`, `answer`, `answerText`, `steps`, `explanation`, `confidence`, `searchQueries`, `mathChecks`, `claimsToVerify`.
3. **Grounding**:
   - `verifyMathChecks()` uses `mathjs` to evaluate each `{expression, expected}` with an allow-list of characters and blocked dangerous identifiers.
   - `searchMany(searchQueries)` calls the configured search provider:
     - `TAVILY_API_KEY` (recommended) → Tavily Search API
     - `BRAVE_SEARCH_API_KEY` → Brave Web Search API
     - otherwise DuckDuckGo HTML (no key, best effort)
4. **Verifier** (`AI_VERIFIER_MODEL`, default `anthropic/claude-haiku-5.5` — a different model family from the solver):
   - System prompt: `VERIFIER_SYSTEM_PROMPT`
   - Input: original question (+ images), proposed solution JSON, live search results, calculator results.
   - Must re-solve independently first, then compare; returns `status` ∈ `verified | corrected | unverified | rejected`, `summary`, `issues`, `corrections`, `confidence`, `citations`, optional `corrected` object.
5. **Resolution**:
   - `verified` → deliver solver's answer; `verified: true`.
   - `corrected` → replace answer/answerText/steps/explanation with the verifier's `corrected` block; `verified: true`.
   - `rejected` → retry once with `AI_ESCALATION_MODEL` (default `google/gemini-3.8-flash`) including the verifier's issues as feedback; re-ground and re-verify.
   - `unverified` (or still `rejected`) → deliver with `verified: false` and confidence capped at 0.5.
6. **Sources** — returned to the UI: verifier citations merged with the retrieved search results (up to 8).
7. **Persistence** — saved to `solves` for the user's history unless `saveHistory` is off or the result is demo mode.

## Model configuration

All via `apps/web/.env.local`:

```env
AI_GATEWAY_BASE_URL=https://ai-gateway.vercel.sh/v1
AI_GATEWAY_API_KEY=vck_...
AI_SOLVER_MODEL=google/gemini-3.5-flash-lite
AI_VERIFIER_MODEL=anthropic/claude-haiku-5.5
AI_ESCALATION_MODEL=google/gemini-3.8-flash
SEARCH_PROVIDER=auto
TAVILY_API_KEY=
BRAVE_SEARCH_API_KEY=
```

You can list models available to your key at:
`GET https://ai-gateway.vercel.sh/v1/models` with `Authorization: Bearer <key>`.

## Demo mode

If `AI_GATEWAY_API_KEY` is missing, `solveQuestion()` returns a clearly labeled demo response explaining how to connect the gateway. It never fabricates an answer.

## Testing

`apps/web/src/lib/ai/pipeline.test.ts` mocks the gateway and search modules and covers: demo mode, verified, corrected, rejected → escalation retry, and unverified. Run with `npm test`.
