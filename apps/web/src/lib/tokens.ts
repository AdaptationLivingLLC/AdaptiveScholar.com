import crypto from "node:crypto";

function pepper(): string {
  if (process.env.NODE_ENV === "production" && !process.env.TOKEN_HASH_PEPPER?.trim()) {
    throw new Error("Extension connection unavailable");
  }
  return process.env.TOKEN_HASH_PEPPER || "adaptive-scholar-dev-pepper";
}

export function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function normalizeConnectCode(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function hashConnectCode(code: string): string {
  return sha256Hex(`connect:${normalizeConnectCode(code)}:${pepper()}`);
}

export function hashExtensionToken(token: string): string {
  return sha256Hex(`ext:${token}:${pepper()}`);
}

/** Human-friendly one-time code, e.g. "K7QM-3XPD". */
export function generateConnectCode(): string {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(8);
  let raw = "";
  for (let i = 0; i < 8; i++) raw += alphabet[bytes[i]! % alphabet.length];
  return `${raw.slice(0, 4)}-${raw.slice(4)}`;
}

export function generateExtensionToken(): string {
  return crypto.randomBytes(32).toString("hex");
}
