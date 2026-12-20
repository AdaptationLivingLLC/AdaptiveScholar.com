import type { QuestionType, StudyMode } from "./questionTypes";

export type { QuestionType, StudyMode } from "./questionTypes";

export interface QuestionOption {
  label: string;
  text: string;
  selected?: boolean;
}

export interface SolveImage {
  /** data:image/...;base64,... */
  dataUrl: string;
  width?: number;
  height?: number;
  alt?: string;
}

export type InputType =
  | "radio"
  | "checkbox"
  | "text"
  | "textarea"
  | "select"
  | "math-field"
  | "monaco"
  | "codemirror"
  | "unknown";

export interface SolveInput {
  questionText: string;
  options?: QuestionOption[];
  questionType?: QuestionType | "AUTO";
  subject?: string | null;
  images?: SolveImage[];
  math?: string[];
  code?: string;
  site?: string;
  pageUrl?: string;
  inputType?: InputType;
  mode?: StudyMode;
}

/** Normalized question captured from a learning-platform page by the extension. */
export interface QuestionContext {
  site: string;
  pageUrl: string;
  questionText: string;
  options?: QuestionOption[];
  questionType: QuestionType;
  inputType?: InputType;
  images?: SolveImage[];
  math?: string[];
  code?: string;
  hasFileUpload?: boolean;
  warnings?: string[];
}

export interface SolutionStep {
  title: string;
  body: string;
}

export interface SourceRef {
  title: string;
  url: string;
  snippet?: string;
}

export interface MathCheck {
  expression: string;
  expected?: string;
  computed?: string;
  ok: boolean | null;
}

export type VerificationStatus = "verified" | "corrected" | "unverified" | "rejected" | "demo";

export interface VerificationInfo {
  status: VerificationStatus;
  summary: string;
  issues: string[];
  corrections: string[];
  sources: SourceRef[];
  mathChecks: MathCheck[];
  model: string;
}

export interface SolveResult {
  solveId?: string;
  subject: string;
  questionType: QuestionType;
  answer: string;
  answerText?: string;
  steps: SolutionStep[];
  explanation: string;
  confidence: number;
  model: string;
  models?: { solver: string; verifier: string; escalation?: string | null };
  verified: boolean;
  verification: VerificationInfo;
  mode: StudyMode;
  latencyMs: number;
  createdAt: string;
  demo?: boolean;
  paywallNudge?: {
    message: string;
    ctaLabel: string;
    ctaUrl: string;
  };
}

export interface ExtensionTokenResponse {
  valid: boolean;
  user?: { id: string; email: string; name: string | null };
}

export interface UserSettings {
  theme?: "system" | "light" | "dark";
  explanationDetail?: "concise" | "standard" | "detailed";
  showConfidence?: boolean;
  defaultMode?: StudyMode;
  saveHistory?: boolean;
  historyRetentionDays?: number | null;
}
