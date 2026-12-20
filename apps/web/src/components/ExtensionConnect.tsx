"use client";

import { useState } from "react";

export function ExtensionConnect({ extensionId, appUrl }: { extensionId?: string; appUrl: string }) {
  const [code, setCode] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  async function generate() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/extension/token", { method: "POST" });
      const data = (await response.json().catch(() => ({}))) as { code?: string; expiresAt?: number; error?: string };
      if (!response.ok || !data.code) throw new Error(data.error || "Could not generate a connect code.");
      setCode(data.code);
      setExpiresAt(data.expiresAt ?? null);
      setCopied(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate a connect code.");
    } finally {
      setLoading(false);
    }
  }

  async function copy() {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setError("Clipboard access was blocked — select and copy the code manually.");
    }
  }

  return (
    <div className="stack">
      <div className="card stack">
        <h2>Connect the Chrome extension</h2>
        <p className="muted small" style={{ marginBottom: 0 }}>
          The extension reads the question you select on supported learning platforms and sends it to your Adaptive
          Scholar backend. Everything it does is visible and user-initiated.
        </p>

        <ol className="small" style={{ paddingLeft: 18, margin: 0 }}>
          <li>Build the extension: <code>npm run build:extension</code> (from the repo root).</li>
          <li>
            Open <code>chrome://extensions</code>, turn on <strong>Developer mode</strong>, click{" "}
            <strong>Load unpacked</strong>, and choose <code>apps/extension/dist</code>.
          </li>
          <li>
            Copy the extension’s ID into <code>apps/web/.env.local</code> as <code>NEXT_PUBLIC_EXTENSION_ID</code>{" "}
            if you want a one-click connect link. (Optional — the connect code works without it.)
          </li>
          <li>
            In the extension popup → <strong>Server &amp; settings</strong>, set the API base URL to <code>{appUrl}</code>
            (production default: <code>https://adaptivescholar.app</code>).
          </li>
          <li>Generate a connect code below, paste it into the extension popup, and click Connect.</li>
        </ol>

        {extensionId ? (
          <a className="btn btn-sm" href={`chrome-extension://${extensionId}/popup.html`}>
            Open extension popup
          </a>
        ) : null}
      </div>

      <div className="card stack">
        <h3 style={{ marginBottom: 0 }}>Your one-time connect code</h3>
        {code ? (
          <>
            <div className="connect-code" aria-label="Connect code">
              {code}
            </div>
            <div className="row">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => void copy()}>
                {copied ? "Copied!" : "Copy code"}
              </button>
              <button type="button" className="btn btn-sm" onClick={() => void generate()} disabled={loading}>
                Generate a new code
              </button>
            </div>
            <p className="tiny muted" style={{ margin: 0 }}>
              {expiresAt ? `Expires at ${new Date(expiresAt).toLocaleTimeString()} (15 minutes). Single use.` : "Single use. Valid for 15 minutes."}
            </p>
          </>
        ) : (
          <>
            <p className="muted small" style={{ marginBottom: 0 }}>
              Codes are single-use and expire after 15 minutes. Generating a code does not sign you out anywhere.
            </p>
            <button type="button" className="btn btn-primary" onClick={() => void generate()} disabled={loading}>
              {loading ? "Generating…" : "Generate connect code"}
            </button>
          </>
        )}
        {error ? <div className="alert alert-error">{error}</div> : null}
      </div>

      <div className="card-soft small">
        <strong>API base URL for the extension:</strong> <code>{appUrl}</code>
        <div className="tiny muted" style={{ marginTop: 6 }}>
          The default server URL is <code>https://adaptivescholar.app</code>. For local development use
          <code>http://localhost:3000</code> in the extension popup’s Server &amp; settings.
        </div>
      </div>
    </div>
  );
}
