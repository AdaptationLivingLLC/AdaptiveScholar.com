"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import {
  QUESTION_TYPE_LABELS,
  STUDY_MODES,
  STUDY_MODE_LABELS,
  type QuestionOption,
  type SolveImage,
  type SolveResult,
  type StudyMode,
} from "@adaptive-scholar/shared";

const MODE_HELP: Record<StudyMode, string> = {
  study: "Full step-by-step explanation",
  quick: "Short answer + brief reasoning",
  practice: "Hints first — reveal answer when ready",
};

function parseOptions(text: string): QuestionOption[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 20);
  return lines.map((line, index) => {
    const m = line.match(/^([A-Za-z])[).:\-]\s*(.+)$/);
    return m ? { label: m[1]!.toUpperCase(), text: m[2]!.trim() } : { label: String.fromCharCode(65 + index), text: line };
  });
}

type PaywallPayload = { title: string; message: string; ctaLabel: string; ctaUrl: string; dismissLabel: string };

function verificationBadge(result: SolveResult): { label: string; className: string } {
  switch (result.verification?.status) {
    case "verified":
      return { label: "✓ Verified", className: "badge badge-success" };
    case "corrected":
      return { label: "✓ Verified & corrected", className: "badge badge-success" };
    case "unverified":
      return { label: "Not independently verified", className: "badge badge-warn" };
    case "rejected":
      return { label: "Verification failed", className: "badge badge-danger" };
    case "demo":
      return { label: "Demo mode", className: "badge badge-warn" };
    default:
      return { label: "Unverified", className: "badge badge-warn" };
  }
}

export function StudyWorkspace({
  signedIn = true,
  defaultMode = "study",
  compact = false,
  display,
  features,
}: {
  signedIn?: boolean;
  defaultMode?: StudyMode;
  compact?: boolean;
  display?: { showSources?: boolean; showConfidence?: boolean; showModelNames?: boolean };
  features?: {
    studyModeEnabled?: boolean;
    quickModeEnabled?: boolean;
    practiceModeEnabled?: boolean;
    imagesEnabled?: boolean;
    followUpsEnabled?: boolean;
  };
}) {
  const showSources = display?.showSources ?? true;
  const showConfidence = display?.showConfidence ?? true;
  const showModelNames = display?.showModelNames ?? false;
  const featuresEnabled = {
    studyModeEnabled: features?.studyModeEnabled ?? true,
    quickModeEnabled: features?.quickModeEnabled ?? true,
    practiceModeEnabled: features?.practiceModeEnabled ?? true,
    imagesEnabled: features?.imagesEnabled ?? true,
    followUpsEnabled: features?.followUpsEnabled ?? true,
  };
  const [questionText, setQuestionText] = useState("");
  const [showOptions, setShowOptions] = useState(false);
  const [optionsText, setOptionsText] = useState("");
  const [images, setImages] = useState<SolveImage[]>([]);
  const [mode, setMode] = useState<StudyMode>(defaultMode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SolveResult | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [paywall, setPaywall] = useState<PaywallPayload | null>(null);
  const [nudgeDismissed, setNudgeDismissed] = useState(false);

  const [followUp, setFollowUp] = useState("");
  const [followUpLoading, setFollowUpLoading] = useState(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);
  const [followUps, setFollowUps] = useState<Array<{ question: string; result: SolveResult }>>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const options = useMemo(() => parseOptions(optionsText), [optionsText]);
  const badge = result ? verificationBadge(result) : null;

  async function addFiles(fileList: FileList | null) {
    if (!fileList) return;
    setError(null);
    const files = Array.from(fileList).slice(0, Math.max(0, 4 - images.length));
    const next: SolveImage[] = [];
    for (const file of files) {
      if (!file.type.startsWith("image/")) {
        setError("Only PNG, JPG, WebP, or GIF images can be attached.");
        continue;
      }
      if (file.size > 8 * 1024 * 1024) {
        setError("Each image must be 8 MB or smaller.");
        continue;
      }
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Could not read that image."));
        reader.readAsDataURL(file);
      }).catch((err: Error) => {
        setError(err.message);
        return "";
      });
      if (dataUrl) next.push({ dataUrl, alt: file.name });
    }
    if (next.length) setImages((prev) => [...prev, ...next].slice(0, 4));
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleSolve(event: React.FormEvent) {
    event.preventDefault();
    if (!questionText.trim()) {
      setError("Type or paste a question first.");
      return;
    }
    setLoading(true);
    setError(null);
    setPaywall(null);
    setNudgeDismissed(false);
    setFollowUps([]);
    setFollowUpError(null);
    try {
      const response = await fetch("/api/solve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: {
            questionText,
            options: showOptions ? options : undefined,
            questionType: "AUTO",
            images: images.length ? images : undefined,
            mode,
            site: "web",
            pageUrl: typeof window !== "undefined" ? window.location.pathname : undefined,
          },
        }),
      });
      const data = (await response.json().catch(() => ({}))) as Partial<SolveResult> & {
        error?: string;
        paywall?: PaywallPayload;
      };
      if (!response.ok) {
        if (response.status === 401) throw new Error("Sign in to solve questions with Adaptive Scholar.");
        if (data.paywall) {
          setPaywall(data.paywall);
          return;
        }
        throw new Error(data.error || "The solver could not complete this question. Please try again.");
      }
      const next = data as SolveResult;
      setResult(next);
      setRevealed(next.mode !== "practice");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  async function handleFollowUp(event: React.FormEvent) {
    event.preventDefault();
    if (!followUp.trim() || !result?.solveId) return;
    setFollowUpLoading(true);
    setFollowUpError(null);
    const asked = followUp.trim();
    try {
      const response = await fetch("/api/solve/follow-up", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ solveId: result.solveId, question: asked }),
      });
      const data = (await response.json().catch(() => ({}))) as Partial<SolveResult> & { error?: string };
      if (!response.ok) throw new Error(data.error || "Could not answer the follow-up.");
      const next = data as SolveResult;
      setFollowUps((prev) => [...prev, { question: asked, result: next }]);
      setFollowUp("");
    } catch (err) {
      setFollowUpError(err instanceof Error ? err.message : "Could not answer the follow-up.");
    } finally {
      setFollowUpLoading(false);
    }
  }

  async function copyText(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      window.setTimeout(() => setCopied((c) => (c === label ? null : c)), 1500);
    } catch {
      setError("Your browser blocked clipboard access.");
    }
  }

  function reset() {
    setResult(null);
    setFollowUps([]);
    setFollowUp("");
    setError(null);
    setPaywall(null);
    setNudgeDismissed(false);
    setRevealed(false);
  }

  return (
    <div className="solve-layout">
      <form className="card stack" onSubmit={handleSolve}>
        <div>
          <h2 style={{ marginBottom: 4 }}>Ask a question</h2>
          <p className="muted small" style={{ marginBottom: 0 }}>
            Type or paste a question, add a screenshot or diagram, and Adaptive Scholar will solve it and run an
            independent fact-check before showing you the answer.
          </p>
        </div>

        {!signedIn ? (
          <div className="alert alert-warn">
            You need a free account to solve questions. <Link href="/login">Sign in</Link> or{" "}
            <Link href="/signup">create an account</Link>.
          </div>
        ) : null}

        <div>
          <label className="label" htmlFor="question">
            Question
          </label>
          <textarea
            id="question"
            className="textarea"
            rows={compact ? 4 : 6}
            placeholder="e.g. Find the equation of the line passing through (2, 7) with slope 3."
            value={questionText}
            onChange={(e) => setQuestionText(e.target.value)}
            maxLength={20_000}
          />
        </div>

        <div className="row">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setShowOptions((v) => !v)}
            aria-expanded={showOptions}
          >
            {showOptions ? "Hide answer choices" : "Add answer choices"}
          </button>
          {featuresEnabled.imagesEnabled ? (
            <>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={images.length >= 4}
              >
                Attach image
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                multiple
                hidden
                onChange={(e) => void addFiles(e.target.files)}
              />
              <span className="tiny muted">{images.length}/4 images</span>
            </>
          ) : null}
        </div>

        {images.length > 0 ? (
          <div className="row">
            {images.map((img, i) => (
              <div key={i} style={{ position: "relative" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.dataUrl} alt={img.alt || `Attached image ${i + 1}`} className="image-preview" />
                <button
                  type="button"
                  className="icon-btn"
                  style={{ position: "absolute", top: -8, right: -8, padding: "1px 6px" }}
                  aria-label={`Remove image ${i + 1}`}
                  onClick={() => setImages((prev) => prev.filter((_, idx) => idx !== i))}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        ) : null}

        {showOptions ? (
          <div>
            <label className="label" htmlFor="options">
              Answer choices (one per line — e.g. “A. y = 3x + 1”)
            </label>
            <textarea
              id="options"
              className="textarea"
              rows={4}
              placeholder={"A. y = 3x + 7\nB. y = 3x - 5\nC. y = 3x + 1\nD. y = -3x + 1"}
              value={optionsText}
              onChange={(e) => setOptionsText(e.target.value)}
            />
          </div>
        ) : null}

        <div>
          <span className="label">Study mode</span>
          <div className="mode-cards" role="radiogroup" aria-label="Study mode">
            {STUDY_MODES.filter((m) =>
              m === "study" ? featuresEnabled.studyModeEnabled : m === "quick" ? featuresEnabled.quickModeEnabled : featuresEnabled.practiceModeEnabled,
            ).map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={mode === m}
                className={`mode-card${mode === m ? " active" : ""}`}
                onClick={() => setMode(m)}
              >
                <strong>{STUDY_MODE_LABELS[m]}</strong>
                <span>{MODE_HELP[m]}</span>
              </button>
            ))}
          </div>
        </div>

        {paywall ? (
          <div className="paywall-card stack" style={{ gap: 8 }} role="alert">
            <h3>{paywall.title}</h3>
            <p className="small muted" style={{ marginBottom: 0 }}>
              {paywall.message}
            </p>
            <div className="row">
              <a
                className="btn btn-primary btn-sm"
                href={paywall.ctaUrl}
                target={/^https?:/i.test(paywall.ctaUrl) ? "_blank" : undefined}
                rel="noopener noreferrer"
              >
                {paywall.ctaLabel}
              </a>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setPaywall(null)}>
                {paywall.dismissLabel || "Dismiss"}
              </button>
            </div>
          </div>
        ) : null}

        {error ? (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        ) : null}

        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? "Solving + fact-checking…" : "Solve & verify"}
        </button>
        <p className="tiny muted" style={{ margin: 0 }}>
          Two-model pipeline: a solver model answers, then an independent verifier cross-checks the work against live
          web sources and calculator checks before the answer is delivered.
        </p>
      </form>

      <div className="card stack" aria-live="polite">
        {loading ? (
          <div className="stack" style={{ alignItems: "center", textAlign: "center", padding: "34px 10px" }}>
            <div
              aria-hidden="true"
              style={{
                width: 34,
                height: 34,
                borderRadius: "50%",
                border: "3px solid var(--border)",
                borderTopColor: "var(--primary)",
                animation: "spin 0.8s linear infinite",
              }}
            />
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            <strong>Solving your question…</strong>
            <span className="muted small">Step 1: solver model works the problem · Step 2: fact-checker verifies against sources</span>
          </div>
        ) : !result ? (
          <div className="stack" style={{ padding: "18px 4px" }}>
            <h2 style={{ marginBottom: 0 }}>Your verified answer appears here</h2>
            <p className="muted small">
              Every response shows the worked steps, the final answer, a confidence score, and the sources and
              calculator checks used by the fact-checking agent.
            </p>
            <ul className="muted small" style={{ margin: 0, paddingLeft: 18 }}>
              <li>Multiple choice, multiple select, true/false, fill-in-the-blank</li>
              <li>Short answer, essay, matching, ordering, numeric, and code questions</li>
              <li>Diagram and formula understanding from attached images</li>
              <li>100% free — no paywalls, quotas, or upgrades</li>
            </ul>
          </div>
        ) : (
          <>
            {result.paywallNudge && !nudgeDismissed ? (
              <div className="paywall-card row" style={{ justifyContent: "space-between" }}>
                <span className="small">{result.paywallNudge.message}</span>
                <span className="row">
                  <a
                    className="btn btn-primary btn-sm"
                    href={result.paywallNudge.ctaUrl}
                    target={/^https?:/i.test(result.paywallNudge.ctaUrl) ? "_blank" : undefined}
                    rel="noopener noreferrer"
                  >
                    {result.paywallNudge.ctaLabel}
                  </a>
                  <button type="button" className="icon-btn" onClick={() => setNudgeDismissed(true)}>
                    Dismiss
                  </button>
                </span>
              </div>
            ) : null}
            <div className="result-header">
              <div className="row">
                <span className="badge">{result.subject || "General"}</span>
                <span className="badge">
                  {QUESTION_TYPE_LABELS[result.questionType] ?? result.questionType}
                </span>
                {badge ? <span className={badge.className}>{badge.label}</span> : null}
              </div>
              <span className="tiny muted">
                {result.latencyMs ? `${(result.latencyMs / 1000).toFixed(1)}s` : ""}
              </span>
            </div>

            {showConfidence && !result.demo ? (
              <div>
                <div className="small muted" style={{ fontWeight: 650 }}>
                  {Math.round((result.confidence ?? 0) * 100)}% confidence
                </div>
                <div className="meter" aria-hidden="true">
                  <span style={{ width: `${Math.max(4, Math.round((result.confidence ?? 0) * 100))}%` }} />
                </div>
              </div>
            ) : null}

            {result.demo ? (
              <div className="alert alert-warn">
                <strong>Demo mode.</strong> No AI provider key is configured, so no answer was generated. Add{" "}
                <code>AI_GATEWAY_API_KEY</code> to <code>apps/web/.env.local</code> to turn on the solver +
                fact-checking pipeline.
              </div>
            ) : null}

            {result.verification?.status === "unverified" ? (
              <div className="alert alert-warn">
                <strong>Not independently verified.</strong> {result.verification.summary || "Treat this answer with caution and verify it yourself."}
              </div>
            ) : null}

            {result.verification?.status === "rejected" ? (
              <div className="alert alert-error">
                <strong>Verification failed.</strong>{" "}
                {result.verification.summary || "The fact-checker rejected this attempt. Try rephrasing the question or ask again."}
              </div>
            ) : null}

            {result.verification?.status === "corrected" ? (
              <div className="alert alert-success">
                <strong>Corrected by the fact-checker.</strong>{" "}
                {result.verification.summary || "The solver’s first draft had an error; the verified answer is shown below."}
              </div>
            ) : null}

            <div className="answer-box">
              <div className="answer-label">Final answer</div>
              {result.mode === "practice" && !revealed ? (
                <div style={{ marginTop: 8 }}>
                  <p className="small muted" style={{ marginBottom: 8 }}>
                    Practice Mode hides the answer until you have tried it. Read the steps, then reveal when ready.
                  </p>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => setRevealed(true)}>
                    Reveal answer
                  </button>
                </div>
              ) : (
                <>
                  <div className="answer-value">{result.answer}</div>
                  {result.answerText ? <div className="answer-sub">{result.answerText}</div> : null}
                </>
              )}
            </div>

            {result.verification && result.verification.mathChecks?.length > 0 ? (
              <div className="row">
                {result.verification.mathChecks.map((check, i) => (
                  <span key={i} className={`badge ${check.ok === false ? "badge-danger" : "badge-success"}`}>
                    {check.ok === false ? "✗" : "✓"} {check.expression} = {check.computed ?? "?"}
                  </span>
                ))}
              </div>
            ) : null}

            {result.steps && result.steps.length > 0 ? (
              <div>
                <h3 style={{ fontSize: "1rem" }}>Step-by-step solution</h3>
                <ol className="step-list">
                  {result.steps.map((step, i) => (
                    <li key={i}>
                      <span className="step-index">{i + 1}</span>
                      <div>
                        <div className="step-title">{step.title}</div>
                        <div className="prose small">{step.body}</div>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}

            {result.explanation ? (
              <details className="details" open>
                <summary>Explanation</summary>
                <div className="prose small" style={{ marginTop: 8 }}>
                  {result.explanation}
                </div>
              </details>
            ) : null}

            <details className="details">
              <summary>Fact-check &amp; verification details</summary>
              <div style={{ marginTop: 8 }} className="small">
                <p>
                  <strong>Status:</strong> {result.verification?.status ?? "unknown"}
                  {result.verification?.summary ? ` — ${result.verification.summary}` : ""}
                </p>
                {result.verification?.issues?.length ? (
                  <div>
                    <strong>Issues found:</strong>
                    <ul className="source-list">
                      {result.verification.issues.map((issue, i) => (
                        <li key={i}>{issue}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {result.verification?.corrections?.length ? (
                  <div>
                    <strong>Corrections applied:</strong>
                    <ul className="source-list">
                      {result.verification.corrections.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {result.verification?.mathChecks?.length ? (
                  <div style={{ marginTop: 6 }}>
                    <strong>Calculator checks:</strong>
                    <ul className="source-list">
                      {result.verification.mathChecks.map((check, i) => (
                        <li key={i}>
                          {check.expression} → {check.computed ?? "error"}
                          {check.expected ? ` (expected ${check.expected})` : ""} — {check.ok === false ? "mismatch" : check.ok === true ? "ok" : "not checked"}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {showSources && result.verification?.sources?.length ? (
                  <div style={{ marginTop: 6 }}>
                    <strong>Sources used by the fact-checker:</strong>
                    <ul className="source-list">
                      {result.verification.sources.map((source, i) => (
                        <li key={i}>
                          <a href={source.url} target="_blank" rel="noopener noreferrer">
                            {source.title || source.url}
                          </a>
                          {source.snippet ? <div className="tiny muted">{source.snippet.slice(0, 200)}</div> : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : showSources ? (
                  <p className="muted">
                    No external web sources were needed for this question; verification was done by independent
                    re-solving and calculator checks.
                  </p>
                ) : null}
                {showModelNames ? (
                  <p className="tiny muted">
                    Solver: {result.models?.solver ?? result.model}
                    {result.models?.escalation ? ` → escalated to ${result.models.escalation}` : ""} · Verifier:{" "}
                    {result.models?.verifier ?? result.verification?.model}
                  </p>
                ) : null}
              </div>
            </details>

            <div className="row">
              <button type="button" className="btn btn-sm" onClick={() => void copyText("answer", `${result.answer}${result.answerText ? `\n${result.answerText}` : ""}`)}>
                {copied === "answer" ? "Copied!" : "Copy answer"}
              </button>
              <button type="button" className="btn btn-sm" onClick={() => void copyText("explanation", `${result.steps.map((s) => `${s.title}\n${s.body}`).join("\n\n")}\n\n${result.explanation}`)}>
                {copied === "explanation" ? "Copied!" : "Copy explanation"}
              </button>
              <button type="button" className="btn btn-sm btn-ghost" onClick={reset}>
                New question
              </button>
            </div>

            {result.solveId && featuresEnabled.followUpsEnabled ? (
              <div className="stack" style={{ gap: 10 }}>
                <h3 style={{ fontSize: "0.98rem", marginBottom: 0 }}>Ask a follow-up</h3>
                {followUps.map((item, i) => (
                  <div key={i} className="card-soft">
                    <div className="small" style={{ fontWeight: 700 }}>
                      You: {item.question}
                    </div>
                    <div className="small" style={{ marginTop: 6 }}>
                      <strong>{item.result.answer}</strong>
                    </div>
                    <div className="prose small muted" style={{ marginTop: 4 }}>
                      {item.result.explanation}
                    </div>
                    <div className="tiny muted" style={{ marginTop: 6 }}>
                      Verification: {item.result.verification?.status}
                    </div>
                  </div>
                ))}
                {followUpError ? <div className="alert alert-error">{followUpError}</div> : null}
                <form className="row" onSubmit={handleFollowUp}>
                  <input
                    className="input"
                    style={{ flex: 1, minWidth: 180 }}
                    placeholder="e.g. Explain why the slope is 3"
                    value={followUp}
                    onChange={(e) => setFollowUp(e.target.value)}
                    maxLength={4000}
                  />
                  <button type="submit" className="btn btn-sm" disabled={followUpLoading || !followUp.trim()}>
                    {followUpLoading ? "Checking…" : "Ask"}
                  </button>
                </form>
              </div>
            ) : null}

            <p className="notice">
              AI-generated — verify before submitting. Adaptive Scholar is a visible study aid; follow your school’s
              academic integrity policy and do not use it during proctored or monitored assessments.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
