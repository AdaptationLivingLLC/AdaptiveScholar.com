import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./gateway", () => ({
  isGatewayConfigured: vi.fn(),
  getModelConfig: vi.fn(() => ({
    solver: "solver-model",
    verifier: "verifier-model",
    escalation: "escalation-model",
  })),
  chatCompletionJSON: vi.fn(),
}));

vi.mock("./search", () => ({
  searchMany: vi.fn(),
}));

import { chatCompletionJSON, isGatewayConfigured } from "./gateway";
import { searchMany } from "./search";
import { solveQuestion } from "./pipeline";

const solverOut = {
  subject: "Mathematics",
  questionType: "MULTIPLE_CHOICE",
  answer: "B",
  answerText: "y = 3x + 1",
  steps: [{ title: "Use point-slope form", body: "y - 7 = 3(x - 2)" }],
  explanation: "Point-slope gives y = 3x + 1.",
  confidence: 0.9,
  searchQueries: [],
  mathChecks: [{ expression: "3*2+1", expected: "7" }],
  claimsToVerify: [],
};

const verified = {
  status: "verified",
  summary: "Independently re-solved; both methods agree.",
  issues: [],
  corrections: [],
  confidence: 0.97,
  citations: [],
};

const input = {
  questionText: "Find the equation of the line through (2, 7) with slope 3.",
  options: [
    { label: "A", text: "y = 3x + 7" },
    { label: "B", text: "y = 3x + 1" },
  ],
  questionType: "AUTO" as const,
  mode: "study" as const,
};

describe("solveQuestion pipeline", () => {
  beforeEach(() => {
    vi.mocked(chatCompletionJSON).mockReset();
    vi.mocked(searchMany).mockReset();
    vi.mocked(searchMany).mockResolvedValue([]);
    vi.mocked(isGatewayConfigured).mockReturnValue(true);
  });

  it("returns a clear demo result when no AI provider is configured", async () => {
    vi.mocked(isGatewayConfigured).mockReturnValue(false);
    const result = await solveQuestion(input);
    expect(result.demo).toBe(true);
    expect(result.verified).toBe(false);
    expect(result.verification.status).toBe("demo");
    expect(chatCompletionJSON).not.toHaveBeenCalled();
  });

  it("delivers a verified answer with calculator checks and sources", async () => {
    vi.mocked(chatCompletionJSON)
      .mockResolvedValueOnce(solverOut)
      .mockResolvedValueOnce({ ...verified, citations: ["https://example.org/math"] });
    vi.mocked(searchMany).mockResolvedValue([
      { title: "Point-slope form", url: "https://example.org/math", snippet: "..." },
    ]);

    const result = await solveQuestion(input);
    expect(result.verified).toBe(true);
    expect(result.verification.status).toBe("verified");
    expect(result.verification.mathChecks[0]).toMatchObject({ expression: "3*2+1", expected: "7", ok: true });
    expect(result.verification.sources[0]?.url).toBe("https://example.org/math");
    expect(result.confidence).toBeCloseTo(0.97);
    expect(chatCompletionJSON).toHaveBeenCalledTimes(2);
  });

  it("applies a correction from the verifier", async () => {
    vi.mocked(chatCompletionJSON)
      .mockResolvedValueOnce(solverOut)
      .mockResolvedValueOnce({
        status: "corrected",
        summary: "The solver chose the wrong option.",
        issues: ["Option B is y = 3x + 1 which does not pass through (2, 7)."],
        corrections: ["Changed final answer to C."],
        confidence: 0.93,
        citations: [],
        corrected: {
          answer: "C",
          answerText: "y = 3x + 1 (corrected)",
          steps: [{ title: "Recompute", body: "y - 7 = 3(x - 2) → y = 3x + 1" }],
          explanation: "Corrected explanation.",
        },
      });

    const result = await solveQuestion(input);
    expect(result.verified).toBe(true);
    expect(result.verification.status).toBe("corrected");
    expect(result.answer).toBe("C");
    expect(result.explanation).toBe("Corrected explanation.");
    expect(result.verification.corrections.length).toBe(1);
  });

  it("escalates to the stronger model when the verifier rejects the draft", async () => {
    vi.mocked(chatCompletionJSON)
      .mockResolvedValueOnce(solverOut)
      .mockResolvedValueOnce({
        status: "rejected",
        summary: "Wrong answer.",
        issues: ["Arithmetic error in step 1."],
        corrections: [],
        confidence: 0.2,
        citations: [],
      })
      .mockResolvedValueOnce({ ...solverOut, answer: "C", answerText: "y = 3x + 1" })
      .mockResolvedValueOnce(verified);

    const result = await solveQuestion(input);
    expect(result.verified).toBe(true);
    expect(result.verification.status).toBe("verified");
    expect(result.models?.escalation).toBe("escalation-model");
    expect(chatCompletionJSON).toHaveBeenCalledTimes(4);
    expect(vi.mocked(chatCompletionJSON).mock.calls[2]?.[0]?.model).toBe("escalation-model");
    expect(vi.mocked(chatCompletionJSON).mock.calls[2]?.[0]?.user).toContain("Arithmetic error in step 1");
  });

  it("flags an unverified answer with capped confidence", async () => {
    vi.mocked(chatCompletionJSON)
      .mockResolvedValueOnce(solverOut)
      .mockResolvedValueOnce({
        status: "unverified",
        summary: "No sources supported the claim.",
        issues: ["Fact could not be confirmed."],
        corrections: [],
        confidence: 0.8,
        citations: [],
      });

    const result = await solveQuestion(input);
    expect(result.verified).toBe(false);
    expect(result.verification.status).toBe("unverified");
    expect(result.confidence).toBeLessThanOrEqual(0.5);
  });
});
