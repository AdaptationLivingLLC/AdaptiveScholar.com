import { QUESTION_TYPE_LABELS } from "@adaptive-scholar/shared/questionTypes";
import { logoSvg } from "../shared/logo";
import type { SolveResult, StudyMode } from "@adaptive-scholar/shared/types";

const HOST_ID = "adaptive-scholar-root";

const STYLES = `
:host { all: initial; }
* { box-sizing: border-box; font-family: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; }
.as-pill {
  position: fixed; transform: translate(-50%, 0); z-index: 2147483647;
  display: inline-flex; align-items: center; gap: 8px;
  background: linear-gradient(135deg, #38bdf8, #2563eb); color: #041e33;
  border: none; border-radius: 999px; padding: 9px 16px; font-size: 13px; font-weight: 700;
  box-shadow: 0 8px 24px rgba(2, 12, 27, 0.5); cursor: pointer; white-space: nowrap;
}
.as-pill:hover { filter: brightness(1.06); }
.as-panel {
  position: fixed; top: 16px; right: 16px; z-index: 2147483646;
  width: min(390px, calc(100vw - 24px)); max-height: calc(100vh - 32px); overflow-y: auto;
  background: #0b1d3a; color: #eaf7ff; border: 1px solid #1f3c66; border-radius: 16px;
  box-shadow: 0 20px 60px rgba(2, 12, 27, 0.6); padding: 16px;
}
.as-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px; }
.as-brand { display: flex; align-items: center; gap: 8px; font-weight: 800; font-size: 14px; }
.as-dot { width: 22px; height: 22px; display: inline-flex; align-items: center; justify-content: center; }
 .as-close { border: 1px solid #1f3c66; background: transparent; color: inherit; border-radius: 8px; padding: 3px 9px; cursor: pointer; font-size: 13px; }
.as-badges { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
.as-badge { display: inline-block; border-radius: 999px; padding: 2px 9px; font-size: 11px; font-weight: 700; background: #0e3150; color: #7dd3fc; }
.as-badge.ok { background: #0d3b2e; color: #34d399; }
.as-badge.warn { background: #3a2a0a; color: #fbbf24; }
.as-badge.bad { background: #3b1420; color: #fb7185; }
.as-question { font-size: 12px; color: #8fb3cf; margin-bottom: 10px; white-space: pre-wrap; max-height: 80px; overflow: hidden; }
.as-answer { background: linear-gradient(135deg, rgba(56, 189, 248, 0.16), rgba(37, 99, 235, 0.14)); border: 1px solid #1f4f7a; border-radius: 10px; padding: 12px 14px; margin: 10px 0; }
.as-label { font-size: 10px; letter-spacing: 0.08em; text-transform: uppercase; font-weight: 800; color: #7dd3fc; }
.as-answer-value { font-size: 17px; font-weight: 800; margin-top: 4px; word-break: break-word; }
.as-answer-sub { font-size: 12px; color: #8fb3cf; margin-top: 3px; }
.as-steps { list-style: none; padding: 0; margin: 10px 0; display: flex; flex-direction: column; gap: 6px; }
.as-steps li { display: flex; gap: 8px; background: #0c2040; border: 1px solid #1f3c66; border-radius: 9px; padding: 8px 10px; font-size: 12.5px; }
.as-step-num { flex: 0 0 auto; width: 20px; height: 20px; border-radius: 6px; background: #0e3150; color: #7dd3fc; font-weight: 800; font-size: 11px; display: inline-flex; align-items: center; justify-content: center; }
.as-step-title { font-weight: 700; margin-bottom: 2px; }
.as-prose { white-space: pre-wrap; word-break: break-word; font-size: 12.5px; line-height: 1.45; }
.as-muted { color: #8fb3cf; }
.as-notice { font-size: 10.5px; color: #8fb3cf; margin-top: 12px; line-height: 1.4; }
.as-btn { border: 1px solid #1f3c66; background: #10274a; color: #eaf7ff; border-radius: 8px; padding: 6px 11px; cursor: pointer; font-size: 12px; font-weight: 600; }
.as-btn.primary { background: linear-gradient(135deg, #38bdf8, #2563eb); border-color: transparent; color: #041e33; font-weight: 800; }
.as-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 8px; }
.as-alert { border-radius: 9px; padding: 9px 11px; font-size: 12.5px; margin-bottom: 10px; background: #3b1420; color: #fb7185; border: 1px solid #5c2340; }
.as-alert.warn { background: #3a2a0a; color: #fbbf24; border-color: #5a4310; }
.as-spinner { width: 26px; height: 26px; border-radius: 50%; border: 3px solid #1f3c66; border-top-color: #38bdf8; animation: as-spin 0.8s linear infinite; margin: 0 auto; }
@keyframes as-spin { to { transform: rotate(360deg); } }
.as-meter { height: 6px; border-radius: 999px; background: #1f3c66; overflow: hidden; margin-top: 5px; }
.as-meter > span { display: block; height: 100%; background: linear-gradient(90deg, #38bdf8, #3b82f6, #60a5fa); border-radius: 999px; }
.as-details { border: 1px solid #1f3c66; border-radius: 9px; padding: 8px 11px; margin-top: 10px; font-size: 12px; background: #0c2040; }
.as-details summary { cursor: pointer; font-weight: 700; }
.as-sources { margin: 6px 0 0; padding-left: 16px; }
.as-sources a { color: #7dd3fc; }
[hidden] { display: none !important; }
`;

function make<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function verificationBadgeClass(result: SolveResult): { text: string; cls: string } {
  switch (result.verification?.status) {
    case "verified":
      return { text: "✓ Verified", cls: "as-badge ok" };
    case "corrected":
      return { text: "✓ Verified & corrected", cls: "as-badge ok" };
    case "unverified":
      return { text: "Not independently verified", cls: "as-badge warn" };
    case "rejected":
      return { text: "Verification failed", cls: "as-badge bad" };
    case "demo":
      return { text: "Demo mode", cls: "as-badge warn" };
    default:
      return { text: "Unverified", cls: "as-badge warn" };
  }
}

export class ScholarOverlay {
  private host: HTMLDivElement;
  private pill: HTMLButtonElement;
  private panel: HTMLDivElement;
  private pillHandler: (() => void) | null = null;

  constructor() {
    this.host = document.createElement("div");
    this.host.id = HOST_ID;
    this.host.style.cssText = "position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647;";
    const shadow = this.host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = STYLES;
    shadow.appendChild(style);

    this.pill = make("button", "as-pill", "Explain with Adaptive Scholar");
    this.pill.type = "button";
    this.pill.hidden = true;
    this.pill.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      const handler = this.pillHandler;
      this.hidePill();
      handler?.();
    });
    shadow.appendChild(this.pill);

    this.panel = make("div", "as-panel");
    this.panel.hidden = true;
    shadow.appendChild(this.panel);
    (document.documentElement || document.body).appendChild(this.host);
  }

  isOwnElement(target: EventTarget | null): boolean {
    return target === this.host;
  }

  showPill(x: number, y: number, onClick: () => void): void {
    this.pillHandler = onClick;
    const left = Math.max(130, Math.min(window.innerWidth - 130, x));
    const top = Math.min(window.innerHeight - 56, Math.max(8, y));
    this.pill.style.left = `${left}px`;
    this.pill.style.top = `${top}px`;
    this.pill.hidden = false;
  }

  hidePill(): void {
    this.pill.hidden = true;
  }

  hide(): void {
    this.panel.hidden = true;
    this.panel.replaceChildren();
  }

  private panelHeader(): HTMLElement {
    const head = make("div", "as-head");
    const brand = make("div", "as-brand");
    const dot = make("span", "as-dot");
    dot.innerHTML = logoSvg(22);
    brand.appendChild(dot);
    brand.appendChild(make("span", undefined, "Adaptive Scholar"));
    const close = make("button", "as-close", "Close");
    close.type = "button";
    close.addEventListener("click", () => this.hide());
    head.appendChild(brand);
    head.appendChild(close);
    return head;
  }

  showLoading(questionText: string): void {
    this.panel.hidden = false;
    this.panel.replaceChildren();
    this.panel.appendChild(this.panelHeader());
    const q = make("div", "as-question", questionText.slice(0, 260));
    this.panel.appendChild(q);
    const box = make("div", "as-card");
    box.style.cssText = "text-align:center;padding:24px 8px;border:1px solid #e2e8f0;border-radius:10px;";
    box.appendChild(make("div", "as-spinner"));
    const title = make("div", undefined, "Solving + fact-checking…");
    title.style.cssText = "font-weight:700;margin-top:10px;font-size:13px;";
    box.appendChild(title);
    box.appendChild(make("div", "as-muted", "1) Solver works the problem  2) Verifier checks sources & math"));
    box.querySelector(".as-muted")?.setAttribute("style", "font-size:11.5px;margin-top:4px;");
    this.panel.appendChild(box);
    this.panel.scrollTop = 0;
  }

  showError(message: string): void {
    this.panel.hidden = false;
    this.panel.replaceChildren();
    this.panel.appendChild(this.panelHeader());
    const alert = make("div", "as-alert", message);
    this.panel.appendChild(alert);
    this.panel.appendChild(
      make("div", "as-muted", "Select a question on the page and click “Explain with Adaptive Scholar” to try again."),
    );
    this.panel.scrollTop = 0;
  }

  showResult(result: SolveResult, mode?: StudyMode): void {
    this.panel.hidden = false;
    this.panel.replaceChildren();
    this.panel.appendChild(this.panelHeader());

    const badges = make("div", "as-badges");
    badges.appendChild(make("span", "as-badge", result.subject || "General"));
    badges.appendChild(
      make("span", "as-badge", QUESTION_TYPE_LABELS[result.questionType as keyof typeof QUESTION_TYPE_LABELS] ?? result.questionType),
    );
    const vb = verificationBadgeClass(result);
    badges.appendChild(make("span", vb.cls, vb.text));
    this.panel.appendChild(badges);

    if (result.demo) {
      this.panel.appendChild(
        make("div", "as-alert warn", "Demo mode: add AI_GATEWAY_API_KEY to the web app to enable verified answers."),
      );
    } else if (result.verification?.status === "unverified") {
      this.panel.appendChild(
        make("div", "as-alert warn", result.verification.summary || "This answer could not be independently verified."),
      );
    } else if (result.verification?.status === "rejected") {
      this.panel.appendChild(
        make("div", "as-alert", result.verification.summary || "The fact-checker rejected this answer. Try again."),
      );
    }

    const confidence = make("div", "as-muted");
    confidence.style.cssText = "font-size:11.5px;font-weight:600;";
    confidence.textContent = `${Math.round((result.confidence ?? 0) * 100)}% confidence`;
    const meter = make("div", "as-meter");
    const fill = make("span");
    fill.style.width = `${Math.max(4, Math.round((result.confidence ?? 0) * 100))}%`;
    meter.appendChild(fill);
    this.panel.appendChild(confidence);
    this.panel.appendChild(meter);

    // Answer box
    const answerBox = make("div", "as-answer");
    answerBox.appendChild(make("div", "as-label", "Final answer"));
    const effectiveMode = mode ?? result.mode;
    if (effectiveMode === "practice" && result.answer) {
      const hiddenWrap = make("div");
      const hint = make("div", "as-muted", "Practice Mode hides the answer until you reveal it. Read the steps first.");
      hint.style.cssText = "font-size:12px;margin:6px 0;";
      const revealBtn = make("button", "as-btn primary", "Reveal answer");
      revealBtn.type = "button";
      revealBtn.addEventListener("click", () => {
        hiddenWrap.replaceChildren();
        hiddenWrap.appendChild(make("div", "as-answer-value", result.answer));
        if (result.answerText) hiddenWrap.appendChild(make("div", "as-answer-sub", result.answerText));
      });
      hiddenWrap.appendChild(hint);
      hiddenWrap.appendChild(revealBtn);
      answerBox.appendChild(hiddenWrap);
    } else {
      answerBox.appendChild(make("div", "as-answer-value", result.answer));
      if (result.answerText) answerBox.appendChild(make("div", "as-answer-sub", result.answerText));
    }
    this.panel.appendChild(answerBox);

    if (result.steps?.length) {
      const list = make("ol", "as-steps");
      result.steps.forEach((step, index) => {
        const li = make("li");
        li.appendChild(make("span", "as-step-num", String(index + 1)));
        const body = make("div");
        body.appendChild(make("div", "as-step-title", step.title));
        body.appendChild(make("div", "as-prose", step.body));
        li.appendChild(body);
        list.appendChild(li);
      });
      this.panel.appendChild(list);
    }

    if (result.explanation) {
      const details = make("details", "as-details");
      details.open = true;
      details.appendChild(make("summary", undefined, "Explanation"));
      const body = make("div", "as-prose");
      body.style.marginTop = "6px";
      body.textContent = result.explanation;
      details.appendChild(body);
      this.panel.appendChild(details);
    }

    const vDetails = make("details", "as-details");
    vDetails.appendChild(make("summary", undefined, "Fact-check & sources"));
    const vBody = make("div");
    vBody.style.marginTop = "6px";
    vBody.appendChild(make("div", "as-muted", `Status: ${result.verification?.status ?? "unknown"}${result.verification?.summary ? ` — ${result.verification.summary}` : ""}`));
    if (result.verification?.sources?.length) {
      const ul = make("ul", "as-sources");
      result.verification.sources.forEach((src) => {
        const li = make("li");
        const a = make("a", undefined, src.title || src.url);
        a.href = src.url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        li.appendChild(a);
        ul.appendChild(li);
      });
      vBody.appendChild(ul);
    } else if (result.verification?.status !== "demo") {
      vBody.appendChild(make("div", "as-muted", "No web sources were needed — verified by independent re-solving and calculator checks."));
    }
    vDetails.appendChild(vBody);
    this.panel.appendChild(vDetails);

    const row = make("div", "as-row");
    const copyBtn = make("button", "as-btn", "Copy answer");
    copyBtn.type = "button";
    copyBtn.addEventListener("click", async () => {
      const text = `${result.answer}${result.answerText ? `\n${result.answerText}` : ""}`;
      try {
        await navigator.clipboard.writeText(text);
        copyBtn.textContent = "Copied!";
        window.setTimeout(() => (copyBtn.textContent = "Copy answer"), 1500);
      } catch {
        copyBtn.textContent = "Copy blocked";
      }
    });
    row.appendChild(copyBtn);
    this.panel.appendChild(row);

    this.panel.appendChild(
      make(
        "div",
        "as-notice",
        "AI-generated — verify before submitting. Adaptive Scholar is a visible study aid; follow your school's academic integrity policy and do not use it during proctored or monitored assessments.",
      ),
    );
    this.panel.scrollTop = 0;
  }
}
