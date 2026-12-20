import { evaluate, simplify } from "mathjs";
import type { MathCheck } from "@adaptive-scholar/shared";

const ALLOWED_EXPRESSION = /^[0-9A-Za-z_+\-*/^().,\s%]+$/;
const BLOCKED_WORDS =
  /\b(import|createUnit|unit|evaluate|parse|simplify|derivative|resolve|config|typed|chain|compile|help|matrix|inv|det|range|map|forEach|filter|reduce)\b/i;

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, "").replace(/,/g, "").replace(/^\+/, "");
}

function numericValue(value: string): number | null {
  const cleaned = value.replace(/[^0-9eE+.\-]/g, "");
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function safeExpression(value: string): string | null {
  const expression = (value ?? "").trim().slice(0, 300);
  if (!expression || expression.length > 300) return null;
  if (!ALLOWED_EXPRESSION.test(expression) || BLOCKED_WORDS.test(expression)) return null;
  return expression;
}

/** Symbolically check whether two expressions are algebraically equivalent (e.g. 2*(x+1) vs 2*x+2). */
function symbolicEqual(a: string, b: string): boolean | null {
  try {
    const diff = simplify(`(${a}) - (${b})`);
    const text = String(diff).trim();
    return text === "0" || text === "-0" || text === "0.0" || Number(text) === 0;
  } catch {
    return null;
  }
}

/** Deterministically evaluate calculator checks supplied by the solver. */
export function verifyMathChecks(checks: Array<{ expression: string; expected?: string }>): MathCheck[] {
  return checks.map((check) => {
    const expression = safeExpression(check.expression ?? "");
    const expected = check.expected?.trim();
    if (!expression) {
      return { expression: check.expression ?? "", expected, ok: null, computed: undefined };
    }
    try {
      let computed: string | undefined;
      try {
        const result = evaluate(expression);
        computed = typeof result === "number" ? String(Number(result.toPrecision(12))) : String(result);
      } catch {
        computed = undefined;
      }

      if (!expected) {
        return { expression, expected, computed, ok: null };
      }

      if (computed !== undefined) {
        const a = numericValue(computed);
        const b = numericValue(expected);
        if (a !== null && b !== null) {
          const scale = Math.max(1, Math.abs(a), Math.abs(b));
          const ok = Math.abs(a - b) <= 1e-6 * scale;
          if (ok) return { expression, expected, computed, ok };
          // Fall through to symbolic check (variables may appear in expected).
        } else if (normalize(computed) === normalize(expected)) {
          return { expression, expected, computed, ok: true };
        }
      }

      const symbolic = symbolicEqual(expression, expected);
      return {
        expression,
        expected,
        computed: symbolic ? expected : computed,
        ok: symbolic,
      };
    } catch {
      return { expression, expected, computed: undefined, ok: null };
    }
  });
}
