import {
  SolveInputSchema,
  SolverOutputSchema,
  VerifierOutputSchema,
  cleanText,
  stripUrlSecrets,
  truncate,
  type MathCheck,
  type SolveInput,
  type SolveResult,
  type SolverOutput,
  type SourceRef,
  type VerifierOutput,
} from "@adaptive-scholar/shared";
import { DEFAULT_APP_CONFIG, type AppConfig, type IntelligenceConfig } from "@adaptive-scholar/shared/config";
import { chatCompletionJSON, getModelConfig, isGatewayConfigured, type GatewayModelConfig } from "./gateway";
import { verifyMathChecks } from "./mathVerify";
import { searchMany } from "./search";
import {
  SOLVER_SYSTEM_PROMPT,
  VERIFIER_SYSTEM_PROMPT,
  buildSolverUserPrompt,
  buildVerifierUserPrompt,
} from "./prompts";

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0.5;
  return Math.max(0, Math.min(1, value));
}

function normalizeInput(raw: SolveInput, config?: AppConfig): SolveInput {
  const parsed = SolveInputSchema.parse(raw);
  const maxChars = config?.limits.maxQuestionChars ?? 20_000;
  const maxOptions = config?.limits.maxOptions ?? 20;
  const maxImages = config?.limits.maxImagesPerQuestion ?? 4;
  const imagesAllowed = config?.features.imagesEnabled !== false;
  return {
    ...parsed,
    questionText: truncate(cleanText(parsed.questionText), maxChars),
    options: parsed.options?.slice(0, maxOptions).map((o) => ({ ...o, text: cleanText(o.text).slice(0, 5_000) })),
    images: imagesAllowed ? parsed.images?.slice(0, Math.max(0, maxImages)) : undefined,
    math: parsed.math?.map((m) => cleanText(m).slice(0, 5_000)),
    code: parsed.code ? cleanText(parsed.code).slice(0, 20_000) : undefined,
    pageUrl: stripUrlSecrets(parsed.pageUrl),
    site: parsed.site ? truncate(cleanText(parsed.site), 60) : undefined,
    mode: parsed.mode ?? "study",
  } satisfies SolveInput;
}

interface PipelineOptions {
  config?: AppConfig;
}

function resolveModels(config?: AppConfig): GatewayModelConfig {
  if (!config) return getModelConfig();
  return {
    solver: config.intelligence.solverModel,
    verifier: config.intelligence.verifierModel,
    escalation: config.intelligence.escalationModel,
  };
}

async function runSolver(
  input: SolveInput,
  model: string,
  images: string[],
  intelligence: IntelligenceConfig,
  feedback?: string,
): Promise<SolverOutput> {
  const raw = await chatCompletionJSON({
    model,
    system: intelligence.solverSystemPrompt.trim() || SOLVER_SYSTEM_PROMPT,
    user: buildSolverUserPrompt(input, feedback, intelligence.explanationDetail),
    images,
    temperature: intelligence.temperature,
    maxTokens: intelligence.maxTokens,
  });
  const parsed = SolverOutputSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error("The solver returned an unexpected format. Please try again.");
  }
  return parsed.data;
}

async function runVerifier(
  input: SolveInput,
  solution: SolverOutput,
  sources: SourceRef[],
  mathChecks: MathCheck[],
  model: string,
  images: string[],
  intelligence: IntelligenceConfig,
): Promise<VerifierOutput> {
  const raw = await chatCompletionJSON({
    model,
    system: intelligence.verifierSystemPrompt.trim() || VERIFIER_SYSTEM_PROMPT,
    user: buildVerifierUserPrompt(input, solution, sources, mathChecks),
    images,
    temperature: 0,
    maxTokens: 3000,
  });
  const parsed = VerifierOutputSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      status: "unverified",
      summary: "The verifier returned an unexpected format, so this answer could not be independently confirmed.",
      issues: ["Verifier response was not valid JSON in the expected shape."],
      corrections: [],
      confidence: 0.4,
      citations: [],
    };
  }
  return parsed.data;
}

async function ground(
  solution: SolverOutput,
  intelligence: IntelligenceConfig,
): Promise<{ sources: SourceRef[]; mathChecks: MathCheck[] }> {
  const mathChecks = verifyMathChecks((solution.mathChecks ?? []).slice(0, intelligence.maxMathChecks));
  const queries = (solution.searchQueries ?? []).slice(0, intelligence.maxSearchQueries);
  const sources =
    intelligence.maxSearchQueries > 0 && intelligence.searchProvider !== "none"
      ? await searchMany(queries, intelligence.searchResultsPerQuery, intelligence.searchProvider)
      : [];
  return { sources, mathChecks };
}

function mergeSources(retrieved: SourceRef[], citations: string[]): SourceRef[] {
  const out: SourceRef[] = [];
  const seen = new Set<string>();
  const byUrl = new Map(retrieved.map((s) => [s.url, s]));
  for (const url of citations) {
    if (!/^https?:\/\//i.test(url) || seen.has(url)) continue;
    seen.add(url);
    const known = byUrl.get(url);
    if (known) out.push(known);
    else {
      let title = url;
      try {
        title = new URL(url).hostname;
      } catch {
        /* keep url */
      }
      out.push({ title, url });
    }
  }
  for (const s of retrieved) {
    if (seen.has(s.url)) continue;
    seen.add(s.url);
    out.push(s);
  }
  return out.slice(0, 8);
}

export function buildDemoResult(input: SolveInput, latencyMs: number): SolveResult {
  return {
    subject: input.subject || "General",
    questionType: input.questionType && input.questionType !== "AUTO" ? input.questionType : "OTHER",
    answer: "AI provider not configured",
    answerText: "Add a Vercel AI Gateway key to enable verified answers.",
    steps: [
      {
        title: "Connect Vercel AI Gateway",
        body: "Create an API key in the Vercel dashboard (Team “Adaptive AI” → AI Gateway → API Keys) and put it in apps/web/.env.local as AI_GATEWAY_API_KEY.",
      },
      {
        title: "Model configuration",
        body: "Set AI_SOLVER_MODEL (default google/gemini-3.5-flash-lite) and AI_VERIFIER_MODEL (default anthropic/claude-haiku-5.5). Restart the web app.",
      },
      {
        title: "Ask again",
        body: "Once the key is saved, your question is solved by the solver model, checked against live web sources and calculator checks, and only then delivered to you with a verification badge.",
      },
    ],
    explanation:
      "This is demo mode. Adaptive Scholar is running without an AI provider key, so no answer was generated. Add AI_GATEWAY_API_KEY to apps/web/.env.local and restart the server to turn on the solver + fact-checking agent pipeline.",
    confidence: 0,
    model: "demo",
    models: { solver: "demo", verifier: "demo", escalation: null },
    verified: false,
    verification: {
      status: "demo",
      summary: "No AI provider configured. Demo response only.",
      issues: [],
      corrections: [],
      sources: [],
      mathChecks: [],
      model: "demo",
    },
    mode: input.mode ?? "study",
    latencyMs,
    createdAt: new Date().toISOString(),
    demo: true,
  };
}

/**
 * Full pipeline (configurable from Admin → Intelligence):
 *   sanitize -> solver -> calculator checks + live web search -> independent verifier
 *   -> (if rejected / strict-unverified) escalate to a stronger model and re-verify -> final answer
 */
export async function solveQuestion(rawInput: SolveInput, options: PipelineOptions = {}): Promise<SolveResult> {
  const started = Date.now();
  const config = options.config;
  const intelligence = config?.intelligence ?? DEFAULT_APP_CONFIG.intelligence;
  const input = normalizeInput(rawInput, config);
  const models = resolveModels(config);
  const mode = input.mode ?? "study";

  if (!isGatewayConfigured()) {
    return buildDemoResult(input, Date.now() - started);
  }

  const images = (input.images ?? []).map((i) => i.dataUrl);

  let solution = await runSolver(input, models.solver, images, intelligence);
  let grounded: { sources: SourceRef[]; mathChecks: MathCheck[] } = { sources: [], mathChecks: [] };
  let verification: VerifierOutput;

  if (intelligence.verificationEnabled) {
    grounded = await ground(solution, intelligence);
    verification = await runVerifier(
      input,
      solution,
      grounded.sources,
      grounded.mathChecks,
      models.verifier,
      images,
      intelligence,
    );
  } else {
    verification = {
      status: "unverified",
      summary: "Independent verification is disabled in Admin → Intelligence.",
      issues: [],
      corrections: [],
      confidence: solution.confidence,
      citations: [],
    };
  }

  const shouldEscalate =
    intelligence.verificationEnabled &&
    intelligence.escalateOnRejection &&
    (verification.status === "rejected" || (intelligence.verificationStrictness === "strict" && verification.status === "unverified"));

  const modelsUsed: { solver: string; verifier: string; escalation: string | null } = {
    solver: models.solver,
    verifier: intelligence.verificationEnabled ? models.verifier : "disabled",
    escalation: null,
  };

  if (shouldEscalate) {
    modelsUsed.escalation = models.escalation;
    try {
      const feedback = verification.issues.length
        ? verification.issues.map((issue, i) => `${i + 1}. ${issue}`).join("\n")
        : verification.summary || "The previous answer was rejected.";
      const retrySolution = await runSolver(input, models.escalation, images, intelligence, feedback);
      const retryGrounded = await ground(retrySolution, intelligence);
      const retryVerification = await runVerifier(
        input,
        retrySolution,
        retryGrounded.sources,
        retryGrounded.mathChecks,
        models.verifier,
        images,
        intelligence,
      );
      solution = retrySolution;
      grounded = retryGrounded;
      verification = retryVerification;
    } catch {
      // Keep the original result so the user still gets a clear response.
    }
  }

  const corrected = verification.status === "corrected" && verification.corrected ? verification.corrected : undefined;
  const finalAnswer = corrected?.answer?.trim() || solution.answer;
  const finalAnswerText = corrected?.answerText?.trim() || solution.answerText || "";
  const finalSteps = corrected?.steps && corrected.steps.length > 0 ? corrected.steps : solution.steps;
  const finalExplanation = corrected?.explanation?.trim() || solution.explanation;

  const verified = verification.status === "verified" || verification.status === "corrected";
  let confidence = verified
    ? clamp01(verification.confidence ?? solution.confidence)
    : Math.min(0.5, clamp01(solution.confidence), clamp01(verification.confidence));

  const issues = [...(verification.issues ?? [])];
  if (verified && confidence < intelligence.confidenceThreshold) {
    issues.push(
      `Confidence ${(confidence * 100).toFixed(0)}% is below the configured threshold (${(intelligence.confidenceThreshold * 100).toFixed(0)}%).`,
    );
  }

  if (!verified && !intelligence.allowUnverifiedDelivery) {
    throw new Error(
      verification.summary ||
        "The independent verifier could not confirm this answer, and unverified answers are disabled in admin settings.",
    );
  }

  confidence = Number(confidence.toFixed(2));
  const questionType =
    input.questionType && input.questionType !== "AUTO" ? input.questionType : solution.questionType;

  return {
    subject: solution.subject || input.subject || "General",
    questionType,
    answer: finalAnswer,
    answerText: finalAnswerText || undefined,
    steps: finalSteps,
    explanation: finalExplanation,
    confidence,
    model: modelsUsed.escalation ?? modelsUsed.solver,
    models: modelsUsed,
    verified,
    verification: {
      status: verification.status,
      summary: verification.summary,
      issues,
      corrections: verification.corrections,
      sources: intelligence.verificationEnabled && intelligence.showSources ? mergeSources(grounded.sources, verification.citations ?? []) : [],
      mathChecks: grounded.mathChecks,
      model: modelsUsed.verifier,
    },
    mode,
    latencyMs: Date.now() - started,
    createdAt: new Date().toISOString(),
  };
}
