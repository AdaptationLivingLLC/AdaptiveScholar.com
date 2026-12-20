import { describe, expect, it } from "vitest";
import { verifyMathChecks } from "./mathVerify";
import { extractJson } from "./gateway";

describe("verifyMathChecks", () => {
  it("evaluates expressions and compares to expected values", () => {
    const [, wrong] = verifyMathChecks([
      { expression: "3*2+7", expected: "13" },
      { expression: "2+2", expected: "5" },
    ]);
    const [right] = verifyMathChecks([{ expression: "3*2+7", expected: "13" }]);
    expect(right).toMatchObject({ expression: "3*2+7", computed: "13", ok: true });
    expect(wrong?.ok).toBe(false);
  });

  it("returns ok null instead of throwing on invalid or unsafe expressions", () => {
    const [invalid, unsafe] = verifyMathChecks([
      { expression: "sqrt(", expected: "1" },
      { expression: "import('fs')", expected: "1" },
    ]);
    expect(invalid?.ok).toBeNull();
    expect(unsafe?.ok).toBeNull();
  });

  it("compares floating point results with tolerance", () => {
    const [check] = verifyMathChecks([{ expression: "sqrt(2)^2", expected: "2" }]);
    expect(check?.ok).toBe(true);
  });

  it("checks symbolic equivalence for expressions with variables", () => {
    const [equivalent, different] = verifyMathChecks([
      { expression: "2*(x+1)", expected: "2*x+2" },
      { expression: "2*(x+1)", expected: "2*x+3" },
    ]);
    expect(equivalent?.ok).toBe(true);
    expect(different?.ok).toBe(false);
  });
});

describe("extractJson", () => {
  it("parses fenced JSON and JSON embedded in prose", () => {
    expect(extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(extractJson('Here you go: {"status":"verified","n":2} thanks')).toEqual({ status: "verified", n: 2 });
  });

  it("throws on non-JSON output", () => {
    expect(() => extractJson("no json here")).toThrow();
  });
});
