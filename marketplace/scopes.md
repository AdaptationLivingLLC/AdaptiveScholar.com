# HighLevel Marketplace OAuth scopes

The app currently uses HighLevel OAuth only to install on a sub-account and store the installation record. It does not read or write HighLevel contact data yet.

## Recommended scope strategy

- Request the **minimum** scopes your app actually uses. HighLevel reviewers check scope justification.
- `contacts.readonly` in `.env.example` and `app-manifest.json` is a placeholder for future CRM-aware features (e.g., showing a student's saved study sessions inside the contact record).
- If you do not read HighLevel data in your first release, request no data scopes and rely on installation/location identifiers returned in the OAuth token response.

## Configuration

`GHL_SCOPES` (comma- or space-separated) in `apps/web/.env.local` is passed to:

`https://marketplace.gohighlevel.com/oauth/chooselocation?...&scope=<GHL_SCOPES>`

The token exchange calls `https://services.leadconnectorhq.com/oauth/token` with `user_type=Location`.

Verify current scope names and OAuth requirements in HighLevel's official developer documentation before submitting the app.
