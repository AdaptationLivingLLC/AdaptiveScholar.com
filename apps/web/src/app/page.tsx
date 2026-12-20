import Link from "next/link";
import { SUPPORTED_PLATFORMS } from "@adaptive-scholar/shared";
import { getAppConfig } from "@/lib/config";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { LogoMark } from "@/components/Logo";

const FEATURES = [
  {
    title: "Reality-checked answers",
    body: "Every answer is independently fact-checked by a second verifier model using live web sources and calculator checks before it reaches you.",
  },
  {
    title: "Smart model routing",
    body: "Adaptive Scholar reads the subject and question type, picks the right model for accuracy and speed, and escalates to a stronger model if the verifier rejects a draft.",
  },
  {
    title: "Every question type",
    body: "Multiple choice, multiple select, true/false, fill-in-the-blank, short answer, essay, matching, ordering, numeric, and code.",
  },
  {
    title: "Diagrams and formulas",
    body: "Attach a screenshot or diagram. Vision models read graphs, figures, and equations, while extracted math text is checked with a calculator engine.",
  },
  {
    title: "Chrome extension for LMS pages",
    body: "Double-click or select a question on Canvas, Blackboard, Moodle, Brightspace, Schoology, and more to get a visible, step-by-step explanation in your side panel.",
  },
  {
    title: "Study history and follow-ups",
    body: "Save solutions, favorite the ones that matter, search your history, and ask follow-up questions like “explain it simpler”. ",
  },
  {
    title: "Practice Mode",
    body: "Hints first, answer revealed only when you ask — built to help you actually learn the material instead of copying an answer.",
  },
  {
    title: "Free and ungated",
    body: "Every feature, every model route, every question type, and unlimited questions — free for every signed-in user. No paywalls, tiers, or quotas.",
  },
];

const FAQS = [
  {
    q: "What makes Adaptive Scholar different from a plain AI chatbot?",
    a: "A chatbot gives you one model's first draft. Adaptive Scholar runs a two-stage pipeline: a solver model works the problem, then an independent verifier model re-solves it and checks factual claims against live web sources and calculator checks. You see the work, the confidence, and the sources.",
  },
  {
    q: "Is it really free?",
    a: "Yes. Every feature is free and available to every signed-in user. There are no paid plans, trials, upgrade walls, credit systems, or daily question limits.",
  },
  {
    q: "What question types are supported?",
    a: "Multiple choice, multiple select, true/false, fill-in-the-blank, short answer, essay, matching, ordering, numeric, and code. Question types are auto-detected and you can also choose them manually.",
  },
  {
    q: "Which learning platforms does the extension work on?",
    a: "Canvas, Blackboard Learn (Original & Ultra), Moodle, Brightspace (D2L), Schoology, ALEKS, Knewton Alta, Learnosity, DeltaMath, Edpuzzle, i-Ready, Edmentum, MyMathLab/MathXL, WeBWorK, WebAssign, McGraw Hill Connect, IXL, Quizizz/Wayground, Hawkes Learning, plus a generic adapter for other platforms.",
  },
  {
    q: "How accurate is it?",
    a: "The verifier checks every answer independently; if it cannot confirm an answer, the result is clearly labeled “Not independently verified”. Answers that depend on facts include the sources the verifier used. No AI is perfect — always review the worked steps and verify before submitting.",
  },
  {
    q: "Is it allowed during proctored exams?",
    a: "No. Adaptive Scholar is a visible study aid with no stealth or anti-detection features. Use it to learn and check your work, and always follow your school's academic integrity policy.",
  },
  {
    q: "Is my data private?",
    a: "Adaptive Scholar never captures LMS passwords, cookies, or hidden fields, never sells your data, and lets you turn off history saving, set automatic retention, export your data, or delete your account at any time.",
  },
];

export default function HomePage() {
  const { branding, access } = getAppConfig();
  const activePlans = access.plans.filter((plan) => plan.active);
  return (
    <>
      <SiteHeader />
      <main>
        <section className="hero">
          <div className="container">
            <span className="hero-eyebrow">
              {branding.platformName} · {branding.companyName}
            </span>
            <h1>{branding.tagline}</h1>
            <p className="lead">
              {branding.productName} by {branding.platformName} — an {branding.companyName} company. Solve questions
              step by step, then let an independent fact-checking agent check the work, live web sources, and
              calculator results before you ever see the answer.
            </p>
            <div className="hero-actions">
              <Link href="/signup" className="btn btn-primary">
                Get started free
              </Link>
              <Link href="/extension" className="btn">
                Get the Chrome extension
              </Link>
            </div>
            <div className="trust-row">
              <span>✓ 100% free — no paywalls or quotas</span>
              <span>✓ Reality-checked answers with sources</span>
              <span>✓ Works on 20+ learning platforms</span>
              <span>✓ No credit card required</span>
            </div>
          </div>
        </section>

        <section className="page-section" id="how">
          <div className="container">
            <h2 className="section-title">How it works</h2>
            <p className="section-sub">Three steps from question to a verified, explained answer.</p>
            <div className="grid grid-3">
              <div className="card">
                <span className="step-num">01</span>
                <h3>Ask or capture a question</h3>
                <p className="muted small">
                  Paste a question, attach a screenshot or diagram in the web app, or double-click a question on a
                  supported LMS page with the Chrome extension.
                </p>
              </div>
              <div className="card">
                <span className="step-num">02</span>
                <h3>Solver + fact-checker run</h3>
                <p className="muted small">
                  A fast solver model works the problem. An independent verifier model re-solves it, checks factual
                  claims against live web search results, and runs calculator checks on numeric steps.
                </p>
              </div>
              <div className="card">
                <span className="step-num">03</span>
                <h3>Read the verified answer</h3>
                <p className="muted small">
                  You get step-by-step reasoning, the final answer, a confidence score, and the sources and checks
                  used by the verifier — clearly labeled as verified, corrected, or unverified.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="page-section" id="platforms">
          <div className="container">
            <h2 className="section-title">Works on the platforms you already use</h2>
            <p className="section-sub">
              The Chrome extension reads the question you select on supported platforms — visibly and only when you
              ask.
            </p>
            <div className="platform-chips">
              {SUPPORTED_PLATFORMS.map((p) => (
                <span className="platform-chip" key={p}>
                  {p}
                </span>
              ))}
            </div>
          </div>
        </section>

        <section className="page-section" id="features">
          <div className="container">
            <h2 className="section-title">Built for real understanding</h2>
            <p className="section-sub">Everything is included, free, and ungated for every signed-in user.</p>
            <div className="grid grid-3">
              {FEATURES.map((f) => (
                <div className="card" key={f.title}>
                  <h3 style={{ fontSize: "1.05rem" }}>{f.title}</h3>
                  <p className="muted small" style={{ marginBottom: 0 }}>
                    {f.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="page-section">
          <div className="container">
            <div className="card feature-split" style={{ padding: 30 }}>
              <div>
                <LogoMark size={44} />
                <h2 className="section-title" style={{ marginTop: 14 }}>
                  Answers grounded in reality, not just generation
                </h2>
                <p className="muted small">
                  The verifier is a different model family from the solver, so it does not simply agree with the first
                  draft. When live sources disagree with the solver, the verifier corrects the answer or rejects it
                  and escalates to a stronger model.
                </p>
                <Link href="/signup" className="btn btn-primary" style={{ marginTop: 8 }}>
                  Try it free
                </Link>
              </div>
              <div className="stack" style={{ gap: 10 }}>
                <div className="card-soft small">
                  <strong>1 · Solver model</strong>
                  <div className="muted">Works the problem, lists steps, proposes calculator checks and search queries.</div>
                </div>
                <div className="card-soft small">
                  <strong>2 · Retrieval &amp; calculator tools</strong>
                  <div className="muted">Fetches live web sources for factual claims and deterministically evaluates numeric expressions.</div>
                </div>
                <div className="card-soft small">
                  <strong>3 · Independent verifier model</strong>
                  <div className="muted">Re-solves the question, compares, and returns verified, corrected, unverified, or rejected with sources.</div>
                </div>
                <div className="card-soft small">
                  <strong>4 · Final answer</strong>
                  <div className="muted">Delivered with a verification badge, confidence score, steps, and citations.</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {activePlans.length > 0 ? (
          <section className="page-section" id="pricing">
            <div className="container">
              <h2 className="section-title">Plans &amp; pricing</h2>
              <p className="section-sub">Choose the plan that fits your study routine.</p>
              <div className="grid grid-3">
                {activePlans.map((plan) => (
                  <div
                    className="card stack"
                    key={plan.id}
                    style={
                      plan.highlighted
                        ? { borderColor: "var(--primary)", boxShadow: "0 0 0 2px color-mix(in srgb, var(--primary) 25%, transparent)" }
                        : undefined
                    }
                  >
                    {plan.badge ? (
                      <span className="badge" style={{ alignSelf: "flex-start" }}>
                        {plan.badge}
                      </span>
                    ) : null}
                    <div>
                      <h3 style={{ marginBottom: 2 }}>{plan.name}</h3>
                      {plan.description ? (
                        <p className="muted small" style={{ marginBottom: 0 }}>
                          {plan.description}
                        </p>
                      ) : null}
                    </div>
                    <div>
                      <span style={{ fontSize: "1.9rem", fontWeight: 850 }}>{plan.priceLabel}</span>{" "}
                      <span className="muted small">/ {plan.interval.replace("_", " ")}</span>
                    </div>
                    {plan.features.length > 0 ? (
                      <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
                        {plan.features.map((feature, i) => (
                          <li key={i}>{feature}</li>
                        ))}
                      </ul>
                    ) : null}
                    {plan.ctaUrl ? (
                      <a className="btn btn-primary" href={plan.ctaUrl} target="_blank" rel="noopener noreferrer">
                        {plan.ctaLabel}
                      </a>
                    ) : (
                      <span className="btn btn-primary" aria-disabled="true">
                        {plan.ctaLabel}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        <section className="page-section" id="faq">
          <div className="container-narrow">
            <h2 className="section-title">Frequently asked questions</h2>
            {FAQS.map((item) => (
              <details className="faq-item" key={item.q}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="page-section">
          <div className="container">
            <div className="card" style={{ textAlign: "center", padding: 40 }}>
              <h2 className="section-title">Ready to understand any question?</h2>
              <p className="section-sub" style={{ margin: "0 auto 20px" }}>
                Create a free account, ask a question in the web app, or install the Chrome extension.
              </p>
              <div className="row" style={{ justifyContent: "center" }}>
                <Link href="/signup" className="btn btn-primary">
                  Create free account
                </Link>
                <Link href="/extension" className="btn">
                  Chrome extension setup
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
