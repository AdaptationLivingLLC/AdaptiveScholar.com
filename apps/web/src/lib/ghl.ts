import { createPublicKey, verify } from "node:crypto";

export function webhookKey() {
  try {
    const key = createPublicKey((process.env.GHL_WEBHOOK_PUBLIC_KEY || "").replace(/\\n/g, "\n"));
    if (key.asymmetricKeyType === "ed25519") return key;
  } catch {
    // Incomplete or invalid configuration keeps the integration unavailable.
  }
  return null;
}

export function ghlConfigured() {
  return Boolean(process.env.GHL_CLIENT_ID?.trim() && process.env.GHL_CLIENT_SECRET?.trim() &&
    process.env.GHL_APP_ID?.trim() && webhookKey());
}

export function ghlScopes() {
  return (process.env.GHL_SCOPES || "").split(/[ ,]+/).filter(Boolean);
}

// Accept only a signed event for the configured app. Installation bookkeeping
// never grants a user access to a plan or links their study history.
export function installationEvent(bytes: Buffer, signature: string | null) {
  const key = webhookKey();
  const appId = process.env.GHL_APP_ID?.trim();
  if (!key || !appId || !signature) return null;
  try {
    if (!verify(null, bytes, key, Buffer.from(signature, "base64"))) return null;
    const data = JSON.parse(bytes.toString("utf8"));
    if (data?.appId !== appId || typeof data.locationId !== "string" ||
        !data.locationId.trim() || data.locationId.length > 128 ||
        (data.type !== "INSTALL" && data.type !== "UNINSTALL")) return null;
    return {
      type: data.type as "INSTALL" | "UNINSTALL",
      locationId: data.locationId as string,
      companyId: typeof data.companyId === "string" ? data.companyId : null,
    };
  } catch {
    return null;
  }
}
