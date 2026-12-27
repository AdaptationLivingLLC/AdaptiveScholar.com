import { purgeExpiredHistory } from "@/lib/solves";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  await purgeExpiredHistory(user.id, user.historyRetentionDays);
  const db = getDb();
  const stats = await db
    .prepare(
      `SELECT COUNT(*) as total,
              COALESCE(AVG(confidence), 0) as "avgConfidence",
              SUM(CASE WHEN verified = 1 THEN 1 ELSE 0 END) as "verifiedCount"
       FROM solves WHERE user_id = ?`,
    )
    .get(user.id) as { total: number; avgConfidence: number; verifiedCount: number };
  const subjects = await db
    .prepare(
      `SELECT subject, COUNT(*) as count FROM solves WHERE user_id = ? AND subject IS NOT NULL
       GROUP BY subject ORDER BY count DESC LIMIT 5`,
    )
    .all(user.id) as Array<{ subject: string; count: number }>;
  const recent = await db
    .prepare("SELECT id, question_text, subject, question_type, answer, verified, created_at FROM solves WHERE user_id = ? ORDER BY created_at DESC LIMIT 5")
    .all(user.id) as Array<{
    id: string;
    question_text: string;
    subject: string | null;
    question_type: string;
    answer: string;
    verified: number;
    created_at: string;
  }>;
  const extensionTokens = await db
    .prepare("SELECT COUNT(*) as count FROM extension_tokens WHERE user_id = ? AND revoked_at IS NULL")
    .get(user.id) as { count: number };

  return (
    <>
      <SiteHeader />
      <main className="container page-section stack" style={{ gap: 24 }}>
        <div className="between">
          <div>
            <h1 style={{ fontSize: "1.9rem", marginBottom: 4 }}>
              Welcome{user.name ? `, ${user.name}` : ""}
            </h1>
            <p className="muted" style={{ marginBottom: 0 }}>
              {user.email} · {user.planId === "free" ? "Free account" : user.planId}
            </p>
          </div>
          <Link href="/study" className="btn btn-primary">
            Ask a new question
          </Link>
        </div>

        <div className="grid grid-4">
          <div className="card stat-card">
            <div className="stat-value">{stats.total}</div>
            <div className="stat-label">Questions studied</div>
          </div>
          <div className="card stat-card">
            <div className="stat-value">{Math.round((stats.avgConfidence ?? 0) * 100)}%</div>
            <div className="stat-label">Average confidence</div>
          </div>
          <div className="card stat-card">
            <div className="stat-value">{stats.verifiedCount ?? 0}</div>
            <div className="stat-label">Fact-check verified</div>
          </div>
          <div className="card stat-card">
            <div className="stat-value">{extensionTokens.count}</div>
            <div className="stat-label">Connected extension{extensionTokens.count === 1 ? "" : "s"}</div>
          </div>
        </div>

        <div className="grid grid-2" style={{ alignItems: "start" }}>
          <div className="card stack">
            <div className="between">
              <h2 style={{ marginBottom: 0, fontSize: "1.15rem" }}>Recent solutions</h2>
              <Link href="/history" className="small">
                View all →
              </Link>
            </div>
            {recent.length === 0 ? (
              <p className="muted small" style={{ marginBottom: 0 }}>
                No questions yet. <Link href="/study">Ask your first question →</Link>
              </p>
            ) : (
              recent.map((item) => (
                <div className="list-item" key={item.id}>
                  <div className="row" style={{ marginBottom: 6 }}>
                    {item.subject ? <span className="badge">{item.subject}</span> : null}
                    <span className={`badge ${item.verified ? "badge-success" : "badge-warn"}`}>
                      {item.verified ? "verified" : "unverified"}
                    </span>
                    <span className="tiny muted">{new Date(item.created_at).toLocaleString()}</span>
                  </div>
                  <div className="q-snippet">{item.question_text}</div>
                  <div className="small" style={{ marginTop: 4 }}>
                    <strong>{item.answer}</strong>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="stack">
            <div className="card stack">
              <h2 style={{ marginBottom: 0, fontSize: "1.15rem" }}>Chrome extension</h2>
              <p className="muted small" style={{ marginBottom: 0 }}>
                {extensionTokens.count > 0
                  ? "Your extension is connected. Double-click or select a question on a supported learning platform to get a verified explanation."
                  : "Connect the Chrome extension to capture questions on supported learning platforms."}
              </p>
              <div className="row">
                <Link href="/extension" className="btn btn-sm">
                  {extensionTokens.count > 0 ? "Manage extension" : "Connect extension"}
                </Link>
              </div>
            </div>

            <div className="card stack">
              <h2 style={{ marginBottom: 0, fontSize: "1.15rem" }}>Top subjects</h2>
              {subjects.length === 0 ? (
                <p className="muted small" style={{ marginBottom: 0 }}>
                  Your subject breakdown will appear here.
                </p>
              ) : (
                subjects.map((s) => (
                  <div className="between small" key={s.subject}>
                    <span>{s.subject}</span>
                    <span className="muted">{s.count}</span>
                  </div>
                ))
              )}
            </div>

            <div className="card-soft small">
              <strong>Study responsibly.</strong> Use Adaptive Scholar to understand questions and check your work.
              Follow your school’s academic integrity policy — <Link href="/academic-integrity">read more</Link>.
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
