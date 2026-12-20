"use client";

import { useState } from "react";
import type { UserSettings } from "@adaptive-scholar/shared";

export function SettingsForm({
  initial,
}: {
  initial: {
    name: string | null;
    email: string;
    settings: UserSettings;
    historyRetentionDays: number | null;
  };
}) {
  const [name, setName] = useState(initial.name ?? "");
  const [defaultMode, setDefaultMode] = useState(initial.settings.defaultMode ?? "study");
  const [explanationDetail, setExplanationDetail] = useState(initial.settings.explanationDetail ?? "standard");
  const [saveHistory, setSaveHistory] = useState(initial.settings.saveHistory !== false);
  const [retention, setRetention] = useState(
    initial.historyRetentionDays ? String(initial.historyRetentionDays) : "keep",
  );
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setStatus(null);
    setError(null);
    try {
      const response = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          settings: {
            defaultMode,
            explanationDetail,
            saveHistory,
            historyRetentionDays: retention === "keep" ? null : Number(retention),
          },
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(data.error || "Could not save settings.");
      setStatus("Settings saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setBusy(false);
    }
  }

  async function clearHistory() {
    if (!window.confirm("Delete ALL of your saved solution history? This cannot be undone.")) return;
    const response = await fetch("/api/history", { method: "DELETE" });
    if (response.ok) setStatus("History deleted.");
    else setError("Could not delete history.");
  }

  async function deleteAccount() {
    if (!window.confirm("Delete your account and all saved data? This cannot be undone.")) return;
    const response = await fetch("/api/account", { method: "DELETE" });
    if (response.ok) window.location.href = "/";
    else setError("Could not delete your account.");
  }

  return (
    <div className="stack">
      <form className="card stack" onSubmit={save}>
        <h2 style={{ marginBottom: 0 }}>Profile &amp; preferences</h2>
        <div className="field" style={{ marginBottom: 0 }}>
          <label className="label" htmlFor="email">
            Email
          </label>
          <input id="email" className="input" value={initial.email} disabled readOnly />
        </div>
        <div className="field" style={{ marginBottom: 0 }}>
          <label className="label" htmlFor="name">
            Name
          </label>
          <input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
        </div>
        <div className="grid grid-2">
          <div className="field" style={{ marginBottom: 0 }}>
            <label className="label" htmlFor="defaultMode">
              Default study mode
            </label>
            <select
              id="defaultMode"
              className="select"
              value={defaultMode}
              onChange={(e) => setDefaultMode(e.target.value as UserSettings["defaultMode"] & string)}
            >
              <option value="study">Study Mode</option>
              <option value="quick">Quick Answer</option>
              <option value="practice">Practice Mode</option>
            </select>
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label className="label" htmlFor="detail">
              Explanation detail
            </label>
            <select
              id="detail"
              className="select"
              value={explanationDetail}
              onChange={(e) => setExplanationDetail(e.target.value as NonNullable<UserSettings["explanationDetail"]>)}
            >
              <option value="concise">Concise</option>
              <option value="standard">Standard</option>
              <option value="detailed">Detailed</option>
            </select>
          </div>
        </div>
        <label className="row small" style={{ gap: 8 }}>
          <input type="checkbox" checked={saveHistory} onChange={(e) => setSaveHistory(e.target.checked)} />
          Save my solution history
        </label>
        <div className="field" style={{ marginBottom: 0 }}>
          <label className="label" htmlFor="retention">
            History retention
          </label>
          <select id="retention" className="select" value={retention} onChange={(e) => setRetention(e.target.value)}>
            <option value="keep">Keep until I delete it</option>
            <option value="90">Auto-delete after 90 days</option>
            <option value="30">Auto-delete after 30 days</option>
            <option value="7">Auto-delete after 7 days</option>
          </select>
        </div>
        {status ? <div className="alert alert-success">{status}</div> : null}
        {error ? <div className="alert alert-error">{error}</div> : null}
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Saving…" : "Save settings"}
        </button>
      </form>

      <div className="card stack">
        <h2 style={{ marginBottom: 0 }}>Data &amp; account</h2>
        <p className="muted small" style={{ marginBottom: 0 }}>
          You are in control of your data. Adaptive Scholar never sells your data and never captures LMS credentials.
        </p>
        <div className="row">
          <button type="button" className="btn btn-sm" onClick={() => void clearHistory()}>
            Delete all history
          </button>
          <button type="button" className="btn btn-sm btn-danger" onClick={() => void deleteAccount()}>
            Delete my account
          </button>
        </div>
      </div>
    </div>
  );
}
