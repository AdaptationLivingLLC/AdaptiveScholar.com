import { QUESTION_TYPE_LABELS, STUDY_MODE_LABELS } from "@adaptive-scholar/shared/questionTypes";
import { logoSvg } from "../shared/logo";
import type { SolveResult, StudyMode } from "@adaptive-scholar/shared/types";
import type { BackgroundRequest, BackgroundResponse, StoredState } from "../shared/messages";

const app = document.getElementById("app")!;

let state: StoredState | null = null;
let current: SolveResult | null = null;
let activeMode: StudyMode = "study";
let loading = false;
let error: string | null = null;
let revealed = false;
let draft = "";

function send<T>(request: BackgroundRequest): Promise<BackgroundResponse<T>> {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(request, (response: BackgroundResponse<T> | undefined) => {
      if (chrome.runtime.lastError) resolve({ ok: false, error: chrome.runtime.lastError.message });
      else resolve(response ?? { ok: false, error: "No response from background worker." });
    });
  });
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function badgeInfo(result: SolveResult): { text: string; cls: string } {
  switch (result.verification?.status) {
    case "verified":
      return { text: "✓ Verified", cls: "badge ok" };
    case "corrected":
      return { text: "✓ Verified & corrected", cls: "badge ok" };
    case "unverified":
      return { text: "Not independently verified", cls: "badge warn" };
    case "rejected":
      return { text: "Verification failed", cls: "badge bad" };
    case "demo":
      return { text: "Demo mode", cls: "badge warn" };
    default:
      return { text: "Unverified", cls: "badge warn" };
  }
}

function renderHeader(): HTMLElement {
  const header = el("div", "header");
  const brand = el("div", "brand");
  const mark = el("span", "mark");
  mark.innerHTML = logoSvg(28);
  brand.appendChild(mark);
  const text = el("div");
  text.appendChild(el("div", "brand-name", "Adaptive Scholar"));
  text.appendChild(el("div", "brand-sub", "by Adaptive AI — an Adaptation Living LLC company"));
  brand.appendChild(text);
  header.appendChild(brand);
  header.appendChild(el("span", "badge", STUDY_MODE_LABELS[activeMode]));
  return header;
}

function renderResult(result: SolveResult): HTMLElement {
  const card = el("div", "card");
  const badges = el("div", "row");
  badges.appendChild(el("span", "badge", result.subject || "General"));
  badges.appendChild(
    el("span", "badge", QUESTION_TYPE_LABELS[result.questionType] ?? result.questionType),
  );
  const vb = badgeInfo(result);
  badges.appendChild(el("span", vb.cls, vb.text));
  card.appendChild(badges);

  if (result.demo) {
    card.appendChild(el("div", "alert warn", "Demo mode: add AI_GATEWAY_API_KEY to the web app to enable verified answers."));
  } else if (result.verification?.status === "unverified") {
    card.appendChild(el("div", "alert warn", result.verification.summary || "This answer could not be independently verified."));
  } else if (result.verification?.status === "rejected") {
    card.appendChild(el("div", "alert bad", result.verification.summary || "The fact-checker rejected this answer. Try asking again."));
  } else if (result.verification?.status === "corrected") {
    card.appendChild(el("div", "alert ok", result.verification.summary || "The fact-checker corrected the solver's first draft."));
  }

  const conf = el("div", "tiny muted", `${Math.round((result.confidence ?? 0) * 100)}% confidence`);
  card.appendChild(conf);
  const meter = el("div", "meter");
  const fill = el("span");
  fill.style.width = `${Math.max(4, Math.round((result.confidence ?? 0) * 100))}%`;
  meter.appendChild(fill);
  card.appendChild(meter);

  const answer = el("div", "answer");
  answer.appendChild(el("div", "answer-label", "Final answer"));
  const effectiveMode = result.mode || activeMode;
  if (effectiveMode === "practice" && !revealed) {
    answer.appendChild(el("div", "small muted", "Practice Mode hides the answer until you reveal it. Read the steps first."));
    const reveal = el("button", "btn btn-sm", "Reveal answer");
    reveal.type = "button";
    reveal.style.marginTop = "6px";
    reveal.addEventListener("click", () => {
      revealed = true;
      render();
    });
    answer.appendChild(reveal);
  } else {
    answer.appendChild(el("div", "answer-value", result.answer));
    if (result.answerText) answer.appendChild(el("div", "answer-sub", result.answerText));
  }
  card.appendChild(answer);

  if (result.steps?.length) {
    const list = el("ol", "steps");
    result.steps.forEach((step, index) => {
      const li = el("li");
      li.appendChild(el("span", "step-num", String(index + 1)));
      const body = el("div");
      body.appendChild(el("div", "step-title", step.title));
      body.appendChild(el("div", "prose", step.body));
      li.appendChild(body);
      list.appendChild(li);
    });
    card.appendChild(list);
  }

  if (result.explanation) {
    const exp = el("details");
    exp.open = true;
    exp.appendChild(el("summary", undefined, "Explanation"));
    const body = el("div", "prose");
    body.style.marginTop = "6px";
    body.textContent = result.explanation;
    exp.appendChild(body);
    card.appendChild(exp);
  }

  const vd = el("details");
  vd.appendChild(el("summary", undefined, "Fact-check & sources"));
  const vbBody = el("div", "small muted");
  vbBody.style.marginTop = "6px";
  vbBody.textContent = `Status: ${result.verification?.status ?? "unknown"}${result.verification?.summary ? ` — ${result.verification.summary}` : ""}`;
  vd.appendChild(vbBody);
  if (result.verification?.sources?.length) {
    const ul = el("ul", "sources");
    result.verification.sources.forEach((src) => {
      const li = el("li");
      const a = el("a", undefined, src.title || src.url);
      a.href = src.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      li.appendChild(a);
      ul.appendChild(li);
    });
    vd.appendChild(ul);
  }
  card.appendChild(vd);

  const actions = el("div", "row");
  const copy = el("button", "btn btn-sm", "Copy answer");
  copy.type = "button";
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(`${result.answer}${result.answerText ? `\n${result.answerText}` : ""}`);
      copy.textContent = "Copied!";
      window.setTimeout(() => (copy.textContent = "Copy answer"), 1500);
    } catch {
      copy.textContent = "Copy blocked";
    }
  });
  const newBtn = el("button", "btn btn-sm", "New question");
  newBtn.type = "button";
  newBtn.addEventListener("click", () => {
    current = null;
    revealed = false;
    error = null;
    render();
  });
  actions.appendChild(copy);
  actions.appendChild(newBtn);
  card.appendChild(actions);

  card.appendChild(
    el(
      "div",
      "notice",
      "AI-generated — verify before submitting. Adaptive Scholar is a visible study aid; follow your school's academic integrity policy and do not use it during proctored or monitored assessments.",
    ),
  );
  return card;
}

function renderManualForm(): HTMLElement {
  const card = el("div", "card");
  card.appendChild(el("div", "small", "Ask a question directly"));
  const textarea = el("textarea", "textarea");
  textarea.placeholder = "Type or paste a question…";
  textarea.value = draft;
  textarea.addEventListener("input", () => (draft = textarea.value));
  card.appendChild(textarea);
  const solve = el("button", "btn btn-primary", loading ? "Solving + fact-checking…" : "Solve & verify");
  solve.type = "button";
  solve.disabled = loading || !state?.token;
  solve.addEventListener("click", async () => {
    if (!draft.trim()) return;
    loading = true;
    error = null;
    render();
    const res = await send<SolveResult>({
      type: "AS_SOLVE",
      payload: {
        context: { questionText: draft, site: "sidepanel", pageUrl: "", questionType: "AUTO" },
        mode: activeMode,
      },
    });
    loading = false;
    if (res.ok && res.data) {
      current = res.data;
      draft = "";
      revealed = current.mode !== "practice";
    } else {
      error = res.error || "Could not solve that question.";
    }
    render();
  });
  card.appendChild(solve);
  return card;
}

function render(): void {
  app.replaceChildren();
  app.appendChild(renderHeader());

  if (!state) {
    app.appendChild(el("div", "muted", "Loading…"));
    return;
  }

  if (error) app.appendChild(el("div", "alert bad", error));

  if (!state.token) {
    const card = el("div", "card");
    card.appendChild(el("strong", undefined, "Not connected yet"));
    card.appendChild(el("div", "small muted", "Open the extension popup and paste a one-time connect code from the Extension page of the web app."));
    const openConnect = el("button", "btn", "Open connect page");
    openConnect.type = "button";
    openConnect.addEventListener("click", () => void chrome.tabs.create({ url: `${state!.apiBase}/extension` }));
    card.appendChild(openConnect);
    app.appendChild(card);
  }

  if (loading) {
    const card = el("div", "card center");
    card.appendChild(el("div", "spinner"));
    card.appendChild(el("strong", undefined, "Solving + fact-checking…"));
    card.appendChild(el("div", "tiny muted", "Solver model working · Verifier model checking sources & math"));
    app.appendChild(card);
  } else if (current) {
    app.appendChild(renderResult(current));
  } else {
    const empty = el("div", "card");
    empty.appendChild(el("strong", undefined, "Explain a question on the page"));
    empty.appendChild(
      el(
        "div",
        "small muted",
        "Select or double-click a question on a supported learning platform, then click the “Explain with Adaptive Scholar” pill that appears near your selection. You can also right-click a selected question.",
      ),
    );
    app.appendChild(empty);
    if (state.token) app.appendChild(renderManualForm());
  }

  const footer = el("div", "footer");
  const link = el("a", undefined, "Academic integrity");
  link.addEventListener("click", () => void chrome.tabs.create({ url: `${state!.apiBase}/academic-integrity` }));
  footer.appendChild(link);
  footer.appendChild(document.createTextNode(" · Visible, user-initiated study aid · © Adaptation Living LLC"));
  app.appendChild(footer);
}

async function init(): Promise<void> {
  const resp = await send<StoredState>({ type: "AS_GET_STATE" });
  state = resp.data ?? null;
  if (state) {
    current = state.lastResult;
    activeMode = state.mode;
    revealed = current ? current.mode !== "practice" : false;
  }
  render();

  chrome.runtime.onMessage.addListener((message: { type?: string; result?: SolveResult }) => {
    if (message?.type === "AS_SOLVE_RESULT" && message.result) {
      current = message.result;
      loading = false;
      error = null;
      revealed = current.mode !== "practice";
      render();
    }
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes.lastResult && current === null) {
      current = (changes.lastResult.newValue as SolveResult | null | undefined) ?? null;
      revealed = current ? current.mode !== "practice" : false;
      render();
    }
    if (changes.mode) {
      activeMode = (changes.mode.newValue as StudyMode) ?? "study";
      render();
    }
  });
}

void init();
