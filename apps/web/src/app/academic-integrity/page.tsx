import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata: Metadata = { title: "Academic integrity" };

export default function AcademicIntegrityPage() {
  return (
    <>
      <SiteHeader />
      <main className="container-narrow page-section stack">
        <h1>Academic integrity &amp; acceptable use</h1>
        <div className="card stack">
          <p>
            Adaptive Scholar is a <strong>visible, user-initiated study tool</strong>. It is designed to help you
            understand questions, learn the steps behind a solution, and check your own work.
          </p>
          <p>
            <strong>Use it to learn — not to misrepresent your work.</strong> Academic integrity policies vary by
            school, course, and instructor. Many allow AI tutoring and study support; many prohibit AI assistance on
            graded or assessed work. Read your syllabus and your school&apos;s academic integrity policy before using any
            AI tool on assessed work.
          </p>
        </div>
        <div className="card stack">
          <h2>What Adaptive Scholar will not do</h2>
          <ul>
            <li>No stealth, “invisible”, “undetectable”, or proctoring-evasion modes.</li>
            <li>No hidden overlays, silent auto-answering, or simulated human typing to evade monitoring.</li>
            <li>No bypassing of proctoring software, lockdown browsers, screen monitoring, or LMS rules.</li>
            <li>No help with live proctored exams, monitored tests, IQ tests, or employment interviews.</li>
          </ul>
          <p className="muted small" style={{ marginBottom: 0 }}>
            Every answer is labeled “AI-generated — verify before submitting.” If you are in a proctored or monitored
            assessment, do not use Adaptive Scholar.
          </p>
        </div>
        <div className="card stack">
          <h2>How to use it well</h2>
          <ul>
            <li>Try the question yourself first, then compare with the worked steps.</li>
            <li>Use Practice Mode — hints first, answer revealed only when you ask.</li>
            <li>Check the verification badge and sources; if an answer is marked unverified, double-check it.</li>
            <li>Ask follow-up questions to understand the “why”, not just the final answer.</li>
          </ul>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
