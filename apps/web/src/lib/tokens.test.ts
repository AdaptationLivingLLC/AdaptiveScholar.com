import { describe, expect, it } from "vitest";
import { generateConnectCode, hashConnectCode, normalizeConnectCode } from "./tokens";

describe("extension connect codes", () => {
  it("generates XXXX-XXXX codes using unambiguous characters", () => {
    const code = generateConnectCode();
    expect(code).toMatch(/^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
  });

  it("normalizes formatting before hashing", () => {
    expect(normalizeConnectCode(" abcd-efgh ")).toBe("ABCDEFGH");
    expect(hashConnectCode("abcd-efgh")).toBe(hashConnectCode("ABCDEFGH"));
    expect(hashConnectCode("ABCD-EFGH")).not.toBe(hashConnectCode("ABCD-EFGX"));
  });
});
