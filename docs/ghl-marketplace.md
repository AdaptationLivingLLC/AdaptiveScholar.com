# Adaptive Scholar in HighLevel

**Private pilot draft.** The standalone web app defaults to free access. This repository does not establish a published listing, a customer subscription, or a paid entitlement.

## Commercial proposal

Start with tutoring centers and test-prep programs. A center buys one subscription per HighLevel location. Its instructors invite learners, who use the web workspace without receiving access to the center’s CRM. Include a defined monthly question allowance so the center can budget for usage. Measure actual model calls, retries, image and retrieval costs during the pilot before choosing a price or committing to a margin.

Test one concrete workflow first. A tutor walks a student through a worked example, switches to hints for the next problem and asks the student to explain their reasoning. A learner’s saved work stays private unless a separate sharing feature and permissions are introduced.

## Integration in this repository

| Route | Current behavior |
| --- | --- |
| `/api/ghl/config` | Reports configuration and proposed endpoints. This does not prove an install succeeded. |
| `/api/ghl/oauth/start` | Begins an app-initiated flow with a short-lived browser state cookie when configured. |
| `/api/ghl/oauth/callback` | Exchanges the code, checks state and records the location and company IDs. It discards OAuth tokens. |
| `/api/ghl/webhook` | Requires a signed event for this app and handles location installation records only. |
| `/embed/study` | Uses a separate Adaptive Scholar session. If the browser blocks embedded cookies, open the full workspace. |
| `/api/ext/health` | Checks storage and server configuration. Test actual answers separately. |

## Before the private pilot

1. Confirm DNS and HTTPS for the production hostname. Verify sign-in, history deletion, AI results and support contact delivery there.
2. Register a private test app for a location. Confirm the actual install entry point and redirect contract. A direct callback without the original browser state will fail. Test both app-initiated and Marketplace-initiated installation.
3. Configure the server environment with `GHL_APP_ID`, `GHL_CLIENT_ID`, `GHL_CLIENT_SECRET`, `GHL_REDIRECT_URI=https://adaptivescholar.app/api/ghl/oauth/callback` and `GHL_WEBHOOK_PUBLIC_KEY` from a trusted provider source. Keep secrets out of Git and browser code. Configure `GHL_SCOPES` only for reviewed features. No contact read access is used.
4. Verify a real test delivery against the draft receiver. It expects a base64 Ed25519 signature in `x-ghl-signature` over the raw body with `appId`, `locationId` and `type` of `INSTALL` or `UNINSTALL`. Confirm the provider's current key, actual payload and retry behavior before relying on it. Validate a repeat install, duplicate delivery, uninstall and reinstall in an isolated location.
5. Register the proposed Custom Page at `https://adaptivescholar.app/embed/study`. Verify iframe behavior, session continuity, mobile layout, accessibility and a full-page fallback in the actual agency and sub-account interfaces.

## Before charging customers

- Establish a verified HighLevel identity handoff and a server-side location membership model. Prevent a member of one location from reading another location’s data. Include invite, removal and account recovery tests.
- Choose billing ownership and approve plan terms. Link subscriptions to locations and authorize both web and extension requests against current entitlements. An OAuth installation alone must never award a paid plan.
- Implement reliable subscription reconciliation, including duplicate and out-of-order notifications, expiration, failed renewal, cancellation and uninstall. Verify the entire lifecycle with test payments in two independent locations.
- Meter actual usage atomically and independently of student history. A learner can disable or delete history. The existing history-based counter is unsuitable for billing or enforcing a commercial allowance.
- Verify support, data handling, learner consent, retention, cancellation and refund language. Approve the final listing, pricing and screenshots only after testing.
