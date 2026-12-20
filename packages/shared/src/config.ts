import { z } from "zod";
import { STUDY_MODES } from "./questionTypes";

/* ------------------------------------------------------------------ *
 * Shared app configuration. Stored in the database (app_config) and
 * editable from the Admin page. Defaults keep everything free/ungated.
 * ------------------------------------------------------------------ */

export const PlanSchema = z.object({
  id: z.string().min(1).max(60).default("pro"),
  name: z.string().min(1).max(80).default("Pro"),
  priceLabel: z.string().max(40).default("$9.99"),
  priceAmount: z.number().min(0).max(100000).default(9.99),
  interval: z.enum(["week", "month", "semester", "year", "one_time", "lifetime"]).default("month"),
  description: z.string().max(400).default(""),
  features: z.array(z.string().max(160)).max(20).default([]),
  ctaLabel: z.string().max(60).default("Upgrade"),
  ctaUrl: z.string().max(1000).default(""),
  badge: z.string().max(40).default(""),
  highlighted: z.boolean().default(false),
  active: z.boolean().default(true),
});
export type PlanConfig = z.infer<typeof PlanSchema>;

const announcementDefaults = { enabled: false, message: "", linkLabel: "", linkUrl: "" };

export const AnnouncementSchema = z.object({
  enabled: z.boolean().default(false),
  message: z.string().max(300).default(""),
  linkLabel: z.string().max(60).default(""),
  linkUrl: z.string().max(500).default(""),
});

const brandingDefaults = {
  productName: "Adaptive Scholar",
  platformName: "Adaptive AI",
  companyName: "Adaptation Living LLC",
  tagline: "Understand any question — step by step.",
  supportEmail: "support@adaptationliving.com",
  footerNote:
    "Adaptive Scholar is a visible, user-initiated study tool. It is not built for proctored or monitored assessments.",
  announcement: announcementDefaults,
};

export const BrandingSchema = z.object({
  productName: z.string().min(1).max(80).default(brandingDefaults.productName),
  platformName: z.string().min(1).max(80).default(brandingDefaults.platformName),
  companyName: z.string().min(1).max(120).default(brandingDefaults.companyName),
  tagline: z.string().max(200).default(brandingDefaults.tagline),
  supportEmail: z.string().max(200).default(brandingDefaults.supportEmail),
  footerNote: z.string().max(300).default(brandingDefaults.footerNote),
  announcement: AnnouncementSchema.default(announcementDefaults),
});
export type BrandingConfig = z.infer<typeof BrandingSchema>;

const paywallDefaults = {
  enabled: false,
  sensitivity: 50,
  enforcement: "hard" as const,
  upgradeUrl: "",
  wallTitle: "You've reached today's free question limit",
  wallMessage: "Upgrade to keep going — or come back tomorrow for more free questions.",
  wallCtaLabel: "See plans",
  wallDismissLabel: "Maybe later",
  showUpgradeBanner: true,
  bannerMessage: "You're using a lot of your daily free questions.",
  trialEnabled: false,
  trialDays: 0,
  trialQuestions: 0,
};

export const PaywallSchema = z.object({
  enabled: z.boolean().default(paywallDefaults.enabled),
  /** 0 = nudge only at the limit; 100 = nudge immediately. Controls how early upgrade prompts appear. */
  sensitivity: z.number().int().min(0).max(100).default(paywallDefaults.sensitivity),
  /** soft = show nudges but don't block; hard = block when the free limit is reached. */
  enforcement: z.enum(["soft", "hard"]).default(paywallDefaults.enforcement),
  upgradeUrl: z.string().max(1000).default(""),
  wallTitle: z.string().max(120).default(paywallDefaults.wallTitle),
  wallMessage: z.string().max(500).default(paywallDefaults.wallMessage),
  wallCtaLabel: z.string().max(60).default(paywallDefaults.wallCtaLabel),
  wallDismissLabel: z.string().max(60).default(paywallDefaults.wallDismissLabel),
  showUpgradeBanner: z.boolean().default(paywallDefaults.showUpgradeBanner),
  bannerMessage: z.string().max(300).default(paywallDefaults.bannerMessage),
  trialEnabled: z.boolean().default(paywallDefaults.trialEnabled),
  trialDays: z.number().int().min(0).max(365).default(paywallDefaults.trialDays),
  trialQuestions: z.number().int().min(0).max(10000).default(paywallDefaults.trialQuestions),
});
export type PaywallConfig = z.infer<typeof PaywallSchema>;

const freeTierDefaults = {
  dailyQuestionLimit: -1,
  allowedModes: ["study", "quick", "practice"] as Array<(typeof STUDY_MODES)[number]>,
  allowImages: true,
  allowFollowUps: true,
  allowHistory: true,
};

export const FreeTierSchema = z.object({
  /** -1 means unlimited (default = fully free). */
  dailyQuestionLimit: z.number().int().min(-1).max(100000).default(freeTierDefaults.dailyQuestionLimit),
  allowedModes: z.array(z.enum(STUDY_MODES)).default(freeTierDefaults.allowedModes),
  allowImages: z.boolean().default(freeTierDefaults.allowImages),
  allowFollowUps: z.boolean().default(freeTierDefaults.allowFollowUps),
  allowHistory: z.boolean().default(freeTierDefaults.allowHistory),
});
export type FreeTierConfig = z.infer<typeof FreeTierSchema>;

const accessDefaults = {
  mode: "free" as const,
  freeTier: freeTierDefaults,
  paywall: paywallDefaults,
  plans: [] as PlanConfig[],
};

export const AccessSchema = z.object({
  /** free = everything free; freemium = limits applied via freeTier/paywall; paid = account must be on an active paid plan. */
  mode: z.enum(["free", "freemium", "paid"]).default("free"),
  freeTier: FreeTierSchema.default(freeTierDefaults),
  paywall: PaywallSchema.default(paywallDefaults),
  plans: z.array(PlanSchema).max(12).default([]),
});
export type AccessConfig = z.infer<typeof AccessSchema>;

const intelligenceDefaults = {
  solverModel: "google/gemini-3.5-flash-lite",
  verifierModel: "anthropic/claude-haiku-5.5",
  escalationModel: "google/gemini-3.8-flash",
  temperature: 0.1,
  maxTokens: 4000,
  confidenceThreshold: 0.6,
  verificationEnabled: true,
  verificationStrictness: "balanced" as const,
  maxSearchQueries: 3,
  searchResultsPerQuery: 3,
  searchProvider: "auto" as const,
  maxMathChecks: 5,
  escalateOnRejection: true,
  showSources: true,
  showConfidence: true,
  showModelNames: false,
  allowUnverifiedDelivery: true,
  explanationDetail: "standard" as const,
  practiceModeHintsFirst: true,
  solverSystemPrompt: "",
  verifierSystemPrompt: "",
};

export const IntelligenceSchema = z.object({
  solverModel: z.string().min(1).max(120).default(intelligenceDefaults.solverModel),
  verifierModel: z.string().min(1).max(120).default(intelligenceDefaults.verifierModel),
  escalationModel: z.string().min(1).max(120).default(intelligenceDefaults.escalationModel),
  temperature: z.number().min(0).max(1.5).default(intelligenceDefaults.temperature),
  maxTokens: z.number().int().min(256).max(16000).default(intelligenceDefaults.maxTokens),
  confidenceThreshold: z.number().min(0).max(1).default(intelligenceDefaults.confidenceThreshold),
  verificationEnabled: z.boolean().default(intelligenceDefaults.verificationEnabled),
  verificationStrictness: z.enum(["relaxed", "balanced", "strict"]).default(intelligenceDefaults.verificationStrictness),
  maxSearchQueries: z.number().int().min(0).max(5).default(intelligenceDefaults.maxSearchQueries),
  searchResultsPerQuery: z.number().int().min(1).max(5).default(intelligenceDefaults.searchResultsPerQuery),
  searchProvider: z.enum(["auto", "tavily", "brave", "duckduckgo", "wikipedia", "none"]).default(intelligenceDefaults.searchProvider),
  maxMathChecks: z.number().int().min(0).max(10).default(intelligenceDefaults.maxMathChecks),
  escalateOnRejection: z.boolean().default(intelligenceDefaults.escalateOnRejection),
  showSources: z.boolean().default(intelligenceDefaults.showSources),
  showConfidence: z.boolean().default(intelligenceDefaults.showConfidence),
  showModelNames: z.boolean().default(intelligenceDefaults.showModelNames),
  allowUnverifiedDelivery: z.boolean().default(intelligenceDefaults.allowUnverifiedDelivery),
  explanationDetail: z.enum(["concise", "standard", "detailed"]).default(intelligenceDefaults.explanationDetail),
  practiceModeHintsFirst: z.boolean().default(intelligenceDefaults.practiceModeHintsFirst),
  /** Leave empty to use the built-in prompt. */
  solverSystemPrompt: z.string().max(8000).default(""),
  verifierSystemPrompt: z.string().max(8000).default(""),
});
export type IntelligenceConfig = z.infer<typeof IntelligenceSchema>;

const featuresDefaults = {
  studyModeEnabled: true,
  quickModeEnabled: true,
  practiceModeEnabled: true,
  imagesEnabled: true,
  followUpsEnabled: true,
  historyEnabled: true,
  webWorkspaceEnabled: true,
  extensionEnabled: true,
  allowSignups: true,
};

export const FeaturesSchema = z.object({
  studyModeEnabled: z.boolean().default(true),
  quickModeEnabled: z.boolean().default(true),
  practiceModeEnabled: z.boolean().default(true),
  imagesEnabled: z.boolean().default(true),
  followUpsEnabled: z.boolean().default(true),
  historyEnabled: z.boolean().default(true),
  webWorkspaceEnabled: z.boolean().default(true),
  extensionEnabled: z.boolean().default(true),
  allowSignups: z.boolean().default(true),
});
export type FeaturesConfig = z.infer<typeof FeaturesSchema>;

export const LimitsSchema = z.object({
  maxQuestionChars: z.number().int().min(500).max(50000).default(20000),
  maxOptions: z.number().int().min(1).max(50).default(20),
  maxImagesPerQuestion: z.number().int().min(0).max(10).default(4),
  maxImageMB: z.number().int().min(1).max(25).default(8),
  rateLimitPerMinute: z.number().int().min(0).max(10000).default(120),
});
export type LimitsConfig = z.infer<typeof LimitsSchema>;

export const AdvancedSchema = z.object({
  maintenanceMode: z.boolean().default(false),
  maintenanceMessage: z.string().max(400).default("Adaptive Scholar is undergoing scheduled maintenance. Please check back shortly."),
});
export type AdvancedConfig = z.infer<typeof AdvancedSchema>;

const limitsDefaults = {
  maxQuestionChars: 20000,
  maxOptions: 20,
  maxImagesPerQuestion: 4,
  maxImageMB: 8,
  rateLimitPerMinute: 120,
};
const advancedDefaults = {
  maintenanceMode: false,
  maintenanceMessage: "Adaptive Scholar is undergoing scheduled maintenance. Please check back shortly.",
};

export const AppConfigSchema = z.object({
  branding: BrandingSchema.default(brandingDefaults),
  access: AccessSchema.default(accessDefaults),
  intelligence: IntelligenceSchema.default(intelligenceDefaults),
  features: FeaturesSchema.default(featuresDefaults),
  limits: LimitsSchema.default(limitsDefaults),
  advanced: AdvancedSchema.default(advancedDefaults),
});
export type AppConfig = z.infer<typeof AppConfigSchema>;

export const DEFAULT_APP_CONFIG: AppConfig = AppConfigSchema.parse({});

export interface PublicAppConfig {
  branding: BrandingConfig;
  access: AccessConfig;
  features: FeaturesConfig;
  display: { showSources: boolean; showConfidence: boolean; showModelNames: boolean };
  maintenance: { enabled: boolean; message: string };
}

export function toPublicConfig(config: AppConfig): PublicAppConfig {
  return {
    branding: config.branding,
    access: config.access,
    features: config.features,
    display: {
      showSources: config.intelligence.showSources,
      showConfidence: config.intelligence.showConfidence,
      showModelNames: config.intelligence.showModelNames,
    },
    maintenance: { enabled: config.advanced.maintenanceMode, message: config.advanced.maintenanceMessage },
  };
}

/** Deep merge a partial patch onto a base config object (arrays replace, objects merge). */
export function mergeConfig(base: AppConfig, patch: unknown): AppConfig {
  return AppConfigSchema.parse(deepMerge(base, patch));
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function deepMerge<T>(base: T, patch: unknown): T {
  if (!isPlainObject(patch)) return base;
  if (!isPlainObject(base)) return patch as T;
  const out: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    const current = out[key];
    if (isPlainObject(value) && isPlainObject(current)) out[key] = deepMerge(current, value);
    else if (value !== undefined) out[key] = value;
  }
  return out as T;
}
