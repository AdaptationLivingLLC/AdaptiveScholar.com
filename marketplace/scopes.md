# HighLevel permissions for the draft pilot

The study workspace uses Adaptive Scholar accounts. It makes no CRM data calls and requests no default contact permission. Leave `GHL_SCOPES` empty until the private app configuration confirms the minimum scope requirements.

Document each proposed scope, the user action that requires it, the endpoint and the retention policy before enabling it. If a future feature requires API access, design encrypted token storage, rotation and revocation first. The current OAuth callback discards tokens.
