# GoHighLevel Marketplace — setup guide

Adaptive Scholar includes everything needed to register it as a HighLevel Marketplace app and embed the study workspace as a Custom Page inside GHL.

## What's already built

| Feature | Route |
|---|---|
| OAuth start (redirects to HighLevel chooselocation) | `GET /api/ghl/oauth/start` |
| OAuth callback (exchanges code for tokens, stores installation) | `GET /api/ghl/oauth/callback` |
| Webhook receiver (install / uninstall events) | `POST /api/ghl/webhook` |
| Embedded Custom Page | `/embed/study` |
| Public config introspection | `GET /api/ghl/config` |

Environment variables (`apps/web/.env.local`):

```env
GHL_CLIENT_ID=
GHL_CLIENT_SECRET=
GHL_REDIRECT_URI=https://adaptivescholar.app/api/ghl/oauth/callback
GHL_SCOPES=contacts.readonly
GHL_WEBHOOK_SECRET=
```

## Step-by-step: register the app with HighLevel

1. Deploy the web app first (Vercel) so you have public HTTPS URLs.
2. Create a developer account / app in the HighLevel Marketplace developer portal (developers.gohighlevel.com, "My Apps" / Marketplace).
3. Fill in the app details from `marketplace/listing.md` and `marketplace/app-manifest.json`.
4. Set the **Redirect URL** to `https://adaptivescholar.app/api/ghl/oauth/callback`.
5. Add the **Webhook URL**: `https://adaptivescholar.app/api/ghl/webhook`.
6. Select the minimum scopes you need. `contacts.readonly` is a placeholder — request only scopes the app actually uses.
7. Configure a **Custom Page**:
   - Name: `Adaptive Scholar`
   - URL: `https://adaptivescholar.app/embed/study`
   - The page posts its height to the parent frame (`adaptive-scholar:height`) so GHL can resize the iframe.
8. Copy the app's **Client ID** and **Client Secret** into `GHL_CLIENT_ID` / `GHL_CLIENT_SECRET` in Vercel env vars and redeploy.
9. In HighLevel, install the app on a test sub-account (run `/api/ghl/oauth/start` or use the marketplace install flow) and confirm:
   - OAuth callback redirects to `/embed/study?ghl=connected`
   - A row is created in `ghl_installations` with the `location_id`
   - Uninstalling removes the row via the webhook
10. Submit the app for Marketplace review with listing copy, screenshots, privacy policy (`/privacy`), terms (`/terms`), and support contact.

## Notes

- The embedded page uses the user's Adaptive Scholar session in that browser. For a fully seamless in-portal login inside GHL, add a GHL-aware sign-in handoff (e.g. pass a short-lived signed token from a GHL custom menu link) in a later phase.
- Webhook signature verification should be added before production (HighLevel signs webhook payloads; consult current HighLevel docs for the exact header/algorithm).
- Marketplace review requirements change; verify current details in HighLevel's official documentation before submitting.
