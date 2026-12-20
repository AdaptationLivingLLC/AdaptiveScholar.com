import { isSensitiveField } from "@adaptive-scholar/shared/sanitize";
import type {
  InputType,
  QuestionContext,
  QuestionOption,
  QuestionType,
  SolveImage,
} from "@adaptive-scholar/shared/types";
import type { SiteAdapter } from "./adapters";

export interface QuestionSignals {
  hasCodeEditor: boolean;
  codeEditorKind?: "monaco" | "codemirror";
  textareaCount: number;
  checkboxCount: number;
  radioCount: number;
  radioLabels: string[];
  selectCount: number;
  textInputCount: number;
  textInputNumeric: boolean;
  mathFieldCount: number;
  text: string;
}

/** Pure classifier — exported for unit tests. */
export function inferQuestionType(signals: QuestionSignals): { questionType: QuestionType; inputType: InputType } {
  if (signals.hasCodeEditor) {
    return { questionType: "CODE", inputType: signals.codeEditorKind ?? "unknown" };
  }
  if (signals.textareaCount > 0) return { questionType: "ESSAY", inputType: "textarea" };
  if (signals.checkboxCount > 0) return { questionType: "MULTIPLE_SELECT", inputType: "checkbox" };
  if (signals.radioCount > 0) {
    const labels = signals.radioLabels.map((l) => l.trim().toLowerCase());
    const isTrueFalse =
      labels.length > 0 && labels.length <= 2 && labels.every((l) => l === "true" || l === "false" || l === "t" || l === "f");
    return { questionType: isTrueFalse ? "TRUE_FALSE" : "MULTIPLE_CHOICE", inputType: "radio" };
  }
  if (signals.mathFieldCount > 0) return { questionType: "FILL_IN_BLANK", inputType: "math-field" };
  if (signals.selectCount > 0) return { questionType: "FILL_IN_BLANK", inputType: "select" };
  if (signals.textInputCount > 0) {
    return { questionType: signals.textInputNumeric ? "NUMERIC" : "FILL_IN_BLANK", inputType: "text" };
  }
  const text = signals.text.toLowerCase();
  if (/match (each|the|the following)|matching question/.test(text)) return { questionType: "MATCHING", inputType: "unknown" };
  if (/order the|put .* in (the )?correct order|arrange .* in order/.test(text)) {
    return { questionType: "ORDERING", inputType: "unknown" };
  }
  return { questionType: "OTHER", inputType: "unknown" };
}

function cleanBlock(value: string, max: number): string {
  return value
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
}

function labelTextFor(input: HTMLInputElement): string {
  try {
    if (input.id) {
      const label = input.ownerDocument.querySelector(`label[for="${CSS.escape(input.id)}"]`);
      if (label) return ((label as HTMLElement).innerText || label.textContent || "").trim();
    }
  } catch {
    /* ignore invalid selectors */
  }
  const wrapping = input.closest("label");
  if (wrapping) return ((wrapping as HTMLElement).innerText || wrapping.textContent || "").trim();
  let sib: Element | null = input.nextElementSibling;
  for (let i = 0; i < 3 && sib; i++, sib = sib.nextElementSibling) {
    const t = ((sib as HTMLElement).innerText || sib.textContent || "").trim();
    if (t) return t;
  }
  return input.getAttribute("aria-label") || input.value || "";
}

function isUsableInput(input: HTMLInputElement): boolean {
  return !isSensitiveField({ name: input.name, id: input.id, type: input.type, autocomplete: input.autocomplete });
}

/** Walk up from the clicked/selected element to the nearest question container. */
export function findQuestionContainer(target: Element, adapter: SiteAdapter): Element {
  const doc = target.ownerDocument;
  for (const selector of adapter.containerSelectors) {
    try {
      const found = target.closest(selector);
      if (found && found !== doc.body && found !== doc.documentElement) return found;
    } catch {
      /* ignore bad selector */
    }
  }
  let el: Element | null = target;
  for (let depth = 0; depth < 8 && el && el !== doc.body; depth++, el = el.parentElement) {
    if (el.querySelector("input[type=radio], input[type=checkbox], textarea, select, math-field, .monaco-editor, .cm-editor")) {
      return el;
    }
  }
  return target.closest("main, article, form") ?? doc.body;
}

export function extractQuestionContext(container: Element, siteId: string, pageUrl: string): QuestionContext {
  const el = container as HTMLElement;
  const fullText = cleanBlock(el.innerText || el.textContent || "", 20_000);

  const monaco = container.querySelector(".monaco-editor");
  const codemirror = container.querySelector(".cm-editor");
  const hasCodeEditor = Boolean(monaco || codemirror);

  const radioInputs: HTMLInputElement[] = [];
  const checkboxInputs: HTMLInputElement[] = [];
  const textInputs: HTMLInputElement[] = [];
  let selectCount = 0;
  let textareaCount = 0;

  container.querySelectorAll("input").forEach((node) => {
    const input = node as HTMLInputElement;
    if (!isUsableInput(input)) return;
    const type = (input.type || "text").toLowerCase();
    if (type === "radio") radioInputs.push(input);
    else if (type === "checkbox") checkboxInputs.push(input);
    else if (["text", "number", "search", "tel", "email", "url", "date"].includes(type)) textInputs.push(input);
  });
  container.querySelectorAll("textarea").forEach((node) => {
    const ta = node as HTMLTextAreaElement;
    if (!isSensitiveField({ name: ta.name, id: ta.id, autocomplete: ta.autocomplete })) textareaCount++;
  });
  container.querySelectorAll("select").forEach((node) => {
    const s = node as HTMLSelectElement;
    if (!isSensitiveField({ name: s.name, id: s.id })) selectCount++;
  });

  const inputs = [...radioInputs, ...checkboxInputs];
  const options: QuestionOption[] = [];
  const seenOptions = new Set<string>();
  inputs.forEach((input, index) => {
    const text = cleanBlock(labelTextFor(input), 5_000);
    if (!text) return;
    const key = text.toLowerCase();
    if (seenOptions.has(key)) return;
    seenOptions.add(key);
    const letterMatch = input.value && /^[A-Za-z]$/.test(input.value) ? input.value.toUpperCase() : null;
    options.push({
      label: letterMatch ?? String.fromCharCode(65 + (options.length % 26)) ?? String(index),
      text,
      selected: input.checked,
    });
  });

  const radioLabels = radioInputs.map((r) => labelTextFor(r).slice(0, 60));

  const mathSet = new Set<string>();
  container.querySelectorAll("math-field").forEach((node) => {
    const value = (node as HTMLElement & { value?: string }).value;
    if (typeof value === "string" && value.trim()) mathSet.add(value.trim().slice(0, 5_000));
  });
  container.querySelectorAll('annotation[encoding="application/x-tex"], script[type="math/tex"]').forEach((node) => {
    const tex = (node.textContent || "").trim();
    if (tex) mathSet.add(tex.slice(0, 5_000));
  });
  const math = Array.from(mathSet).slice(0, 10);

  let code: string | undefined;
  if (hasCodeEditor) {
    const codeEl = monaco?.querySelector(".view-lines") ?? codemirror?.querySelector(".cm-content");
    code = cleanBlock(((codeEl as HTMLElement | null)?.innerText || codeEl?.textContent || ""), 20_000) || undefined;
  }

  const textInputNumeric = textInputs.some(
    (i) => i.type === "number" || /decimal|numeric/i.test(i.getAttribute("inputmode") || ""),
  );

  const { questionType, inputType } = inferQuestionType({
    hasCodeEditor,
    codeEditorKind: monaco ? "monaco" : codemirror ? "codemirror" : undefined,
    textareaCount,
    checkboxCount: checkboxInputs.length,
    radioCount: radioInputs.length,
    radioLabels,
    selectCount,
    textInputCount: textInputs.length,
    textInputNumeric,
    mathFieldCount: container.querySelectorAll("math-field").length,
    text: fullText,
  });

  const warnings: string[] = [];
  if (!fullText) warnings.push("No question text was found in the selected area.");

  return {
    site: siteId,
    pageUrl,
    questionText: fullText,
    options: options.length > 0 ? options.slice(0, 20) : undefined,
    questionType,
    inputType,
    images: [],
    math: math.length ? math : undefined,
    code,
    hasFileUpload: Boolean(container.querySelector("input[type=file]")),
    warnings: warnings.length ? warnings : undefined,
  };
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.readAsDataURL(blob);
  });
}

/** Collect and inline up to 4 meaningful images from the question container. */
export async function collectQuestionImages(container: Element): Promise<SolveImage[]> {
  const images = Array.from(container.querySelectorAll("img")).filter((img) => {
    const src = img.currentSrc || img.src || "";
    if (!/^(https?:|data:image\/)/i.test(src)) return false;
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    const alt = (img.alt || "").toLowerCase();
    return w >= 80 || h >= 80 || /diagram|graph|figure|equation|chart|image/.test(alt);
  });
  const results: SolveImage[] = [];
  for (const img of images) {
    if (results.length >= 4) break;
    const src = img.currentSrc || img.src;
    try {
      if (src.startsWith("data:image/")) {
        results.push({ dataUrl: src, width: img.naturalWidth || undefined, height: img.naturalHeight || undefined, alt: img.alt || undefined });
        continue;
      }
      const response = await fetch(src, { signal: AbortSignal.timeout(4_000) });
      if (!response.ok) continue;
      const blob = await response.blob();
      if (!blob.type.startsWith("image/") || blob.size > 3 * 1024 * 1024) continue;
      const dataUrl = await blobToDataUrl(blob);
      results.push({
        dataUrl,
        width: img.naturalWidth || undefined,
        height: img.naturalHeight || undefined,
        alt: img.alt || undefined,
      });
    } catch {
      /* skip images we cannot read */
    }
  }
  return results;
}

export function sanitizePageUrl(url: string): string {
  try {
    const u = new URL(url);
    if (u.protocol !== "http:" && u.protocol !== "https:") return "";
    return `${u.origin}${u.pathname}`.slice(0, 500);
  } catch {
    return "";
  }
}
