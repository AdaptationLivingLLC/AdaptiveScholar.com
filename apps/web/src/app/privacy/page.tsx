import type { Metadata } from "next";
import { PRODUCT_NAME, COMPANY_NAME } from "@adaptive-scholar/shared";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <>
      <SiteHeader />
      <main className="container-narrow page-section stack">
        <h1>Privacy Policy</h1>
        <p className="muted small">Updated December 27, 2026</p>
        <div className="card stack">
          <h2>What {PRODUCT_NAME} collects</h2>
          <ul>
            <li>
              <strong>Account data:</strong> your email address, optional name, and a securely hashed password.
            </li>
            <li>
              <strong>Questions and solutions:</strong> we process your question, answer options and any images you submit. With history enabled, we save question text, solutions, follow-ups and related details such as the source page URL and verification results. You can turn history off in Settings.
            </li>
            <li>
              <strong>Technical data:</strong> basic request metadata (timestamps, latency, model used, error codes)
              to operate and improve reliability.
            </li>
          </ul>
          <h2>What {PRODUCT_NAME} does not collect</h2>
          <ul>
            <li>No LMS passwords, session cookies, hidden form fields, or keystrokes.</li>
            <li>No pages or content outside the question you explicitly select.</li>
            <li>We do not sell your data.</li>
          </ul>
        </div>
        <div className="card stack">
          <h2>How questions are processed</h2>
          <p>
            Questions you submit are sent over HTTPS to our backend and to AI model providers and, for fact-checking,
            to a web search provider. Those providers process the question to return an answer. Search queries derived
            from your question may be sent to the search provider. Do not include sensitive personal information in
            questions.
          </p>
          <h2>Your choices</h2>
          <ul>
            <li>Turn off history saving in Settings.</li>
            <li>Choose a retention period. Expired items are removed when you next open your dashboard or history, or save another solution.</li>
            <li>Delete individual or all saved solutions at any time.</li>
            <li>Delete your account and all associated data in Settings.</li>
          </ul>
          <h2>Contact</h2>
          <p>
            Questions about privacy? Contact {COMPANY_NAME} through the <a href="/contact">Contact page</a>.
          </p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
