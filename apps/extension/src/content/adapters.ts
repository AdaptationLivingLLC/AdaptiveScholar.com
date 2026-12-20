export interface SiteAdapter {
  id: string;
  displayName: string;
  hostPatterns: RegExp[];
  containerSelectors: string[];
}

export const SITE_ADAPTERS: SiteAdapter[] = [
  {
    id: "canvas",
    displayName: "Canvas",
    hostPatterns: [/instructure\.com$/i, /canvaslms\.com$/i],
    containerSelectors: [".question", ".display_question", ".question_holder", "[data-testid='question']"],
  },
  {
    id: "blackboard",
    displayName: "Blackboard",
    hostPatterns: [/blackboard\.com$/i, /blackboardlearn\.com$/i],
    containerSelectors: ["fieldset.question", "fieldset", "[data-testid='question']", ".question"],
  },
  {
    id: "moodle",
    displayName: "Moodle",
    hostPatterns: [/moodlecloud\.com$/i],
    containerSelectors: [".que", ".que.multichoice", ".que.essay", "[data-region='question']"],
  },
  {
    id: "brightspace",
    displayName: "Brightspace",
    hostPatterns: [/brightspace\.com$/i, /d2l\.com$/i],
    containerSelectors: ["[data-test-id='question']", "d2l-question", ".d2l-question", "fieldset"],
  },
  {
    id: "schoology",
    displayName: "Schoology",
    hostPatterns: [/schoology\.com$/i],
    containerSelectors: [".question", ".quiz-question", "[class*='question']"],
  },
  {
    id: "aleks",
    displayName: "ALEKS",
    hostPatterns: [/aleks\.com$/i],
    containerSelectors: ["#question", ".question", ".problem"],
  },
  {
    id: "knewton",
    displayName: "Knewton Alta",
    hostPatterns: [/knewton\.com$/i],
    containerSelectors: ["[class*='question']", "main"],
  },
  {
    id: "learnosity",
    displayName: "Learnosity",
    hostPatterns: [/learnosity\.com$/i],
    containerSelectors: [".lrn-question", "[class*='question']", "main"],
  },
  {
    id: "deltamath",
    displayName: "DeltaMath",
    hostPatterns: [/deltamath\.com$/i],
    containerSelectors: ["#problem", ".problem", "main"],
  },
  {
    id: "edpuzzle",
    displayName: "Edpuzzle",
    hostPatterns: [/edpuzzle\.com$/i],
    containerSelectors: ["[class*='question']", "main"],
  },
  {
    id: "pearson",
    displayName: "MyMathLab / MathXL",
    hostPatterns: [/mymathlab\.com$/i, /mathxl\.com$/i],
    containerSelectors: ["[class*='question']", ".problem", "main"],
  },
  {
    id: "webwork",
    displayName: "WeBWorK",
    hostPatterns: [/webwork\.maa\.org$/i],
    containerSelectors: [".problem", ".problem-content", "main"],
  },
  {
    id: "webassign",
    displayName: "WebAssign",
    hostPatterns: [/webassign\.net$/i],
    containerSelectors: ["[class*='question']", ".webAssignContent", "main"],
  },
  {
    id: "mcgraw",
    displayName: "McGraw Hill Connect",
    hostPatterns: [/mheducation\.com$/i],
    containerSelectors: ["[class*='question']", "main"],
  },
  {
    id: "ixl",
    displayName: "IXL",
    hostPatterns: [/ixl\.com$/i],
    containerSelectors: [".question-component", "[class*='question']", "main"],
  },
  {
    id: "quizizz",
    displayName: "Quizizz",
    hostPatterns: [/quizizz\.com$/i, /wayground\.com$/i],
    containerSelectors: ["[class*='question']", "main"],
  },
  {
    id: "hawkes",
    displayName: "Hawkes Learning",
    hostPatterns: [/hawkeslearning\.com$/i],
    containerSelectors: ["[class*='question']", "main"],
  },
  {
    id: "generic",
    displayName: "Web page",
    hostPatterns: [/.*/],
    containerSelectors: [
      "[data-testid*='question']",
      ".question",
      ".quiz-question",
      ".display_question",
      ".que",
      "fieldset",
      "main",
      "article",
    ],
  },
];

export const GENERIC_ADAPTER: SiteAdapter = SITE_ADAPTERS[SITE_ADAPTERS.length - 1]!;

export function detectSite(url: string): SiteAdapter {
  let hostname = "";
  try {
    hostname = new URL(url).hostname;
  } catch {
    return GENERIC_ADAPTER;
  }
  return SITE_ADAPTERS.find((adapter) => adapter.hostPatterns.some((pattern) => pattern.test(hostname))) ?? GENERIC_ADAPTER;
}
