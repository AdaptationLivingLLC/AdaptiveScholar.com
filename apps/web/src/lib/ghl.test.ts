import { afterEach, expect, test, vi } from "vitest";
import { generateKeyPairSync, sign } from "node:crypto";
import { ghlConfigured, ghlScopes, installationEvent } from "./ghl";
import { isGatewayConfigured } from "./ai/gateway";

afterEach(() => vi.unstubAllEnvs());

test("no contact scope is requested by default and an incomplete install is unavailable", () => {
  vi.stubEnv("GHL_SCOPES", "");
  vi.stubEnv("GHL_WEBHOOK_PUBLIC_KEY", "");
  expect(ghlScopes()).toEqual([]);
  expect(ghlConfigured()).toBe(false);
});

test("accept only signed installation events for this app and location", () => {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  vi.stubEnv("GHL_APP_ID", "pilot");
  vi.stubEnv("GHL_WEBHOOK_PUBLIC_KEY", publicKey.export({ type: "spki", format: "pem" }).toString());
  const body = Buffer.from(JSON.stringify({ appId: "pilot", locationId: "a", type: "UNINSTALL" }));
  const signature = sign(null, body, privateKey).toString("base64");
  expect(installationEvent(body, signature)).toEqual({ locationId: "a", type: "UNINSTALL", companyId: null });
  expect(installationEvent(body, null)).toBeNull();
  expect(installationEvent(Buffer.from("different"), signature)).toBeNull();
  vi.stubEnv("GHL_APP_ID", "other");
  expect(installationEvent(body, signature)).toBeNull();
});

test("Vercel identity is used only for the default AI gateway", () => {
  vi.stubEnv("AI_GATEWAY_API_KEY", "");
  vi.stubEnv("AI_GATEWAY_BASE_URL", "");
  vi.stubEnv("VERCEL_OIDC_TOKEN", "local-test-identity");
  expect(isGatewayConfigured()).toBe(true);
  vi.stubEnv("AI_GATEWAY_BASE_URL", "https://example.invalid/v1");
  expect(isGatewayConfigured()).toBe(false);
});
