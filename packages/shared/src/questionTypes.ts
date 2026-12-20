export const QUESTION_TYPES = [
  "MULTIPLE_CHOICE",
  "MULTIPLE_SELECT",
  "TRUE_FALSE",
  "FILL_IN_BLANK",
  "SHORT_ANSWER",
  "ESSAY",
  "MATCHING",
  "ORDERING",
  "NUMERIC",
  "CODE",
  "OTHER",
] as const;

export type QuestionType = (typeof QUESTION_TYPES)[number];

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  MULTIPLE_CHOICE: "Multiple choice",
  MULTIPLE_SELECT: "Multiple select",
  TRUE_FALSE: "True / False",
  FILL_IN_BLANK: "Fill in the blank",
  SHORT_ANSWER: "Short answer",
  ESSAY: "Essay",
  MATCHING: "Matching",
  ORDERING: "Ordering",
  NUMERIC: "Numeric",
  CODE: "Code",
  OTHER: "Other",
};

export const STUDY_MODES = ["study", "quick", "practice"] as const;
export type StudyMode = (typeof STUDY_MODES)[number];

export const STUDY_MODE_LABELS: Record<StudyMode, string> = {
  study: "Study Mode",
  quick: "Quick Answer",
  practice: "Practice Mode",
};

export const SUPPORTED_PLATFORMS = [
  "Canvas",
  "Blackboard Learn",
  "Moodle",
  "Brightspace (D2L)",
  "Schoology",
  "ALEKS",
  "Knewton Alta",
  "Learnosity",
  "DeltaMath",
  "Edpuzzle",
  "i-Ready",
  "Edmentum Courseware",
  "MyMathLab / MyLab Math",
  "MathXL",
  "WeBWorK",
  "WebAssign",
  "McGraw Hill Connect",
  "IXL",
  "Quizizz / Wayground",
  "Hawkes Learning",
] as const;
