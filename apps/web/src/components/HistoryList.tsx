"use client";

import { useCallback, useEffect, useState } from "react";

interface HistoryVerification {
  status?: string;
  summary?: string;
  sources?: Array<{ title?: string; url: string }>;
}

interface HistoryItem {
  id: string;
  questionText: string;
  subject: string | null;
  questionType: string;
  site: string | null;
  mode: string;
  answer: string;
  answerText: string | null;
  steps: Array<{ title: string; body: string }>;
  explanation: string;
  confidence: number;
  verified: boolean;
  verification?: HistoryVerification;
  favorited: boolean;
  createdAt: string;
}

export function HistoryList() {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [favoriteOnly, setFavoriteOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (favoriteOnly) params.set("favorite", "true");
      params.set("limit", "50");
      const response = await fetch(`/api/history?${params.toString()}`);
      const data = (await response.json().catch(() => ({}))) as { items?: HistoryItem[]; total?: number; error?: string };
      if (!response.ok) throw new Error(data.error || "Could not load history.");
      setItems(data.items ?? []);
      setTotal(data.total ?? 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load history.");
    } finally {
      setLoading(false);
    }
  }, [q, favoriteOnly]);

  useEffect(() => {
    const handle = window.setTimeout(() => void load(), 250);
    return () => window.clearTimeout(handle);
  }, [load]);

  async function toggleFavorite(item: HistoryItem) {
    const next = !item.favorited;
    const response = await fetch(`/api/history/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ favorited: next }),
    });
    if (response.ok) {
      setItems((prev) => prev.map((it) => (it.id === item.id ? { ...it, favorited: next } : it)));
      if (favoriteOnly && !next) setItems((prev) => prev.filter((it) => it.id !== item.id));
    }
  }

  async function removeItem(id: string) {
    if (!window.confirm("Delete this saved solution?")) return;
    const response = await fetch(`/api/history/${id}`, { method: "DELETE" });
    if (response.ok) {
      setItems((prev) => prev.filter((it) => it.id !== id));
      setTotal((t) => Math.max(0, t - 1));
    }
  }

  return (
    <div className="stack">
      <div className="row">
        <input
          className="input"
          style={{ flex: 1, minWidth: 200 }}
          placeholder="Search your questions and answers…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <label className="row small" style={{ gap: 6 }}>
          <input type="checkbox" checked={favoriteOnly} onChange={(e) => setFavoriteOnly(e.target.checked)} />
          Favorites only
        </label>
      </div>

      <div className="small muted">
        {loading ? "Loading…" : `${total} saved solution${total === 1 ? "" : "s"}`}
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}

      {!loading && items.length === 0 && !error ? (
        <div className="card muted">No solutions saved yet. Head to Study to ask your first question.</div>
      ) : null}

      {items.map((item) => (
        <div className="list-item stack" key={item.id} style={{ gap: 8 }}>
          <div className="between">
            <div className="row">
              {item.subject ? <span className="badge">{item.subject}</span> : null}
              <span className="badge">{item.questionType.replace(/_/g, " ").toLowerCase()}</span>
              <span className={`badge ${item.verified ? "badge-success" : "badge-warn"}`}>
                {item.verification?.status || (item.verified ? "verified" : "unverified")}
              </span>
              {item.site ? <span className="tiny muted">via {item.site}</span> : null}
            </div>
            <div className="tiny muted">{new Date(item.createdAt).toLocaleString()}</div>
          </div>
          <div className="q-snippet">{item.questionText}</div>
          <div>
            <strong>{item.answer}</strong>
            {item.answerText ? <span className="muted"> — {item.answerText}</span> : null}
          </div>
          <details className="details" style={{ marginTop: 2 }}>
            <summary>View solution &amp; verification</summary>
            {item.steps?.length ? (
              <ol className="step-list">
                {item.steps.map((step, i) => (
                  <li key={i}>
                    <span className="step-index">{i + 1}</span>
                    <div>
                      <div className="step-title">{step.title}</div>
                      <div className="prose small">{step.body}</div>
                    </div>
                  </li>
                ))}
              </ol>
            ) : null}
            {item.explanation ? <div className="prose small">{item.explanation}</div> : null}
            {item.verification?.summary ? (
              <p className="small muted" style={{ marginTop: 8 }}>
                Verification: {item.verification.summary}
              </p>
            ) : null}
          </details>
          <div className="row">
            <button type="button" className="icon-btn" onClick={() => void toggleFavorite(item)}>
              {item.favorited ? "★ Favorited" : "☆ Favorite"}
            </button>
            <button type="button" className="icon-btn" onClick={() => void removeItem(item.id)}>
              Delete
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
