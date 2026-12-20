"use client";

import Link from "next/link";
import { useState } from "react";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const isSignup = mode === "signup";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isSignup ? { name, email, password } : { email, password }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(data.error || "Something went wrong. Please try again.");
      window.location.href = "/dashboard";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setBusy(false);
    }
  }

  return (
    <form className="card stack auth-card" onSubmit={handleSubmit}>
      <div>
        <h1 style={{ fontSize: "1.6rem" }}>{isSignup ? "Create your free account" : "Welcome back"}</h1>
        <p className="muted small" style={{ marginBottom: 0 }}>
          {isSignup
            ? "Free forever. Every feature included — no paywalls, no quotas, no credit card."
            : "Sign in to continue studying with Adaptive Scholar."}
        </p>
      </div>

      {isSignup ? (
        <div className="field" style={{ marginBottom: 0 }}>
          <label className="label" htmlFor="name">
            Name (optional)
          </label>
          <input
            id="name"
            className="input"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
          />
        </div>
      ) : null}

      <div className="field" style={{ marginBottom: 0 }}>
        <label className="label" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          className="input"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          maxLength={254}
        />
      </div>

      <div className="field" style={{ marginBottom: 0 }}>
        <label className="label" htmlFor="password">
          Password
        </label>
        <input
          id="password"
          className="input"
          type="password"
          required
          minLength={isSignup ? 8 : 1}
          autoComplete={isSignup ? "new-password" : "current-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          maxLength={200}
        />
        {isSignup ? <p className="tiny muted" style={{ margin: "6px 0 0" }}>At least 8 characters.</p> : null}
      </div>

      {error ? (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      ) : null}

      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? "Please wait…" : isSignup ? "Create free account" : "Sign in"}
      </button>

      <p className="small muted" style={{ margin: 0 }}>
        {isSignup ? (
          <>
            Already have an account? <Link href="/login">Sign in</Link>
          </>
        ) : (
          <>
            New to Adaptive Scholar? <Link href="/signup">Create a free account</Link>
          </>
        )}
      </p>
    </form>
  );
}
