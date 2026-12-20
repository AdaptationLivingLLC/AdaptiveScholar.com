import { describe, expect, it } from "vitest";
import { detectSite } from "../src/content/adapters";
import { inferQuestionType, type QuestionSignals } from "../src/content/extract";

const base: QuestionSignals = {
  hasCodeEditor: false,
  textareaCount: 0,
  checkboxCount: 0,
  radioCount: 0,
  radioLabels: [],
  selectCount: 0,
  textInputCount: 0,
  textInputNumeric: false,
  mathFieldCount: 0,
  text: "What is 2 + 2?",
};

describe("detectSite", () => {
  it("matches supported LMS hosts", () => {
    expect(detectSite("https://canvas.instructure.com/courses/1/quizzes/2").id).toBe("canvas");
    expect(detectSite("https://moodle.moodlecloud.com/mod/quiz/attempt.php").id).toBe("moodle");
    expect(detectSite("https://learn.blackboard.com/webapps/assessment/take.jsp").id).toBe("blackboard");
    expect(detectSite("https://deltamath.com/app/student").id).toBe("deltamath");
  });

  it("falls back to the generic adapter for unknown hosts", () => {
    expect(detectSite("https://example.com/quiz").id).toBe("generic");
    expect(detectSite("not a url").id).toBe("generic");
  });
});

describe("inferQuestionType", () => {
  it("classifies code editors", () => {
    expect(inferQuestionType({ ...base, hasCodeEditor: true, codeEditorKind: "monaco" })).toEqual({
      questionType: "CODE",
      inputType: "monaco",
    });
  });

  it("classifies radios as multiple choice or true/false", () => {
    expect(inferQuestionType({ ...base, radioCount: 4, radioLabels: ["A", "B", "C", "D"] })).toEqual({
      questionType: "MULTIPLE_CHOICE",
      inputType: "radio",
    });
    expect(inferQuestionType({ ...base, radioCount: 2, radioLabels: ["True", "False"] })).toEqual({
      questionType: "TRUE_FALSE",
      inputType: "radio",
    });
  });

  it("classifies checkboxes, essays, and numeric inputs", () => {
    expect(inferQuestionType({ ...base, checkboxCount: 3 }).questionType).toBe("MULTIPLE_SELECT");
    expect(inferQuestionType({ ...base, textareaCount: 1 }).questionType).toBe("ESSAY");
    expect(inferQuestionType({ ...base, textInputCount: 1, textInputNumeric: true }).questionType).toBe("NUMERIC");
    expect(inferQuestionType({ ...base, mathFieldCount: 1 })).toEqual({
      questionType: "FILL_IN_BLANK",
      inputType: "math-field",
    });
  });

  it("classifies matching and ordering by text when there are no inputs", () => {
    expect(inferQuestionType({ ...base, text: "Match each term with its definition" }).questionType).toBe("MATCHING");
    expect(inferQuestionType({ ...base, text: "Put the steps in the correct order" }).questionType).toBe("ORDERING");
  });
});
