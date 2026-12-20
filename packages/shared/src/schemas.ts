import { z } from "zod";
import { QUESTION_TYPES, STUDY_MODES } from "./questionTypes";

const dataUrlSchema = z
  .string()
  .max(12_000_000, "Image is too large")
  .refine((v) => /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(v), "Image must be a base64 data URL");

export const SolveInputSchema = z.object({
  questionText: z.string().trim().min(1, "A question is required").max(20_000),
  options: z
    .array(
      z.object({
        label: z.string().max(40),
        text: z.string().max(5_000),
        selected: z.boolean().optional(),
      }),
    )
    .max(20)
    .optional(),
  questionType: z.enum([...QUESTION_TYPES, "AUTO"]).optional(),
  subject: z.string().max(120).nullable().optional(),
  images: z
    .array(
      z.object({
        dataUrl: dataUrlSchema,
        width: z.number().int().positive().max(20_000).optional(),
        height: z.number().int().positive().max(20_000).optional(),
        alt: z.string().max(500).optional(),
      }),
    )
    .max(4)
    .optional(),
  math: z.array(z.string().max(5_000)).max(10).optional(),
  code: z.string().max(20_000).optional(),
  site: z.string().max(60).optional(),
  pageUrl: z.string().max(2_000).optional(),
  inputType: z
    .enum(["radio", "checkbox", "text", "textarea", "select", "math-field", "monaco", "codemirror", "unknown"])
    .optional(),
  mode: z.enum(STUDY_MODES).optional(),
});

export const SolveRequestSchema = z.object({ input: SolveInputSchema });

export const MathCheckRequestSchema = z.object({
  expression: z.string().min(1).max(1_000),
  expected: z.string().max(200).optional(),
});

export const SolverOutputSchema = z.object({
  subject: z.string().max(120).default("General"),
  questionType: z.enum(QUESTION_TYPES).default("OTHER"),
  answer: z.string().min(1).max(2_000),
  answerText: z.string().max(5_000).optional().default(""),
  steps: z
    .array(z.object({ title: z.string().max(200), body: z.string().max(8_000) }))
    .max(20)
    .default([]),
  explanation: z.string().max(20_000).default(""),
  confidence: z.number().min(0).max(1).default(0.7),
  searchQueries: z.array(z.string().max(300)).max(3).default([]),
  mathChecks: z.array(MathCheckRequestSchema).max(5).default([]),
  claimsToVerify: z.array(z.string().max(500)).max(10).default([]),
});

export type SolverOutput = z.infer<typeof SolverOutputSchema>;

export const VerifierOutputSchema = z.object({
  status: z.enum(["verified", "corrected", "unverified", "rejected"]),
  summary: z.string().max(2_000).default(""),
  issues: z.array(z.string().max(800)).max(12).default([]),
  corrections: z.array(z.string().max(800)).max(12).default([]),
  confidence: z.number().min(0).max(1).default(0.7),
  citations: z.array(z.string().max(2_000)).max(10).default([]),
  corrected: z
    .object({
      answer: z.string().max(2_000).optional(),
      answerText: z.string().max(5_000).optional(),
      steps: z
        .array(z.object({ title: z.string().max(200), body: z.string().max(8_000) }))
        .max(20)
        .optional(),
      explanation: z.string().max(20_000).optional(),
    })
    .optional(),
});

export type VerifierOutput = z.infer<typeof VerifierOutputSchema>;

export const ExtensionTokenExchangeSchema = z.object({
  code: z.string().trim().min(4).max(64),
  deviceLabel: z.string().max(100).optional(),
});

export const HistoryListQuerySchema = z.object({
  q: z.string().max(200).optional(),
  subject: z.string().max(120).optional(),
  favorite: z.enum(["true", "false"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});
