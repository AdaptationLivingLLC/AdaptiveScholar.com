"use client";

import { useCallback, useEffect, useState } from "react";
import type { AppConfig, PlanConfig } from "@adaptive-scholar/shared/config";
import { STUDY_MODES, STUDY_MODE_LABELS } from "@adaptive-scholar/shared/questionTypes";

type TabKey = "overview" | "branding" | "access" | "intelligence" | "features" | "users" | "advanced";

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: "overview", label: "Overview" },
  { key: "branding", label: "Branding & content" },
  { key: "access", label: "Access, pricing & paywall" },
  { key: "intelligence", label: "Intelligence & verification" },
  { key: "features", label: "Features & limits" },
  { key: "users", label: "Users & plans" },
  { key: "advanced", label: "Advanced" },
];

interface AdminStats {
  users: number;
  admins: number;
  paidUsers: number;
  solves: number;
  solvesToday: number;
  verified: number;
  verifiedPercent: number;
  avgLatencyMs: number;
  avgConfidence: number;
}

interface AdminUser {
  id: string;
  email: string;
  name: string | null;
  role: string;
  planId: string;
  planStatus: string;
  planExpiresAt: string | null;
  createdAt: string;
  solvesCount: number;
}

function Field({
  label,
  helper,
  children,
}: {
  label: string;
  helper?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="field" style={{ marginBottom: 0 }}>
      <span className="label">{label}</span>
      {children}
      {helper ? <p className="helper" style={{ marginTop: 5 }}>{helper}</p> : null}
    </div>
  );
}

function SwitchRow({
  label,
  helper,
  checked,
  onChange,
}: {
  label: string;
  helper?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="toggle-row">
      <div className="toggle-text">
        <strong>{label}</strong>
        {helper ? <span>{helper}</span> : null}
      </div>
      <button
        type="button"
        className="switch"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
      />
    </div>
  );
}

function RangeRow({
  label,
  helper,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  label: string;
  helper?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format?: (v: number) => string;
  onChange: (next: number) => void;
}) {
  return (
    <div className="field" style={{ marginBottom: 0 }}>
      <span className="label">{label}</span>
      <div className="range-row">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
        />
        <span className="range-value">{format ? format(value) : value}</span>
      </div>
      {helper ? <p className="helper" style={{ marginTop: 5 }}>{helper}</p> : null}
    </div>
  );
}

function UserRowEditor({
  user,
  planOptions,
  onUpdated,
}: {
  user: AdminUser;
  planOptions: string[];
  onUpdated: (user: AdminUser) => void;
}) {
  const [role, setRole] = useState(user.role);
  const [planId, setPlanId] = useState(user.planId);
  const [planStatus, setPlanStatus] = useState(user.planStatus);
  const [planExpiresAt, setPlanExpiresAt] = useState(user.planExpiresAt ? user.planExpiresAt.slice(0, 10) : "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      const response = await fetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          planId,
          planStatus,
          planExpiresAt: planExpiresAt ? new Date(`${planExpiresAt}T23:59:59.999Z`).toISOString() : null,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { user?: AdminUser; error?: string };
      if (!response.ok || !data.user) throw new Error(data.error || "Could not update user.");
      setMsg({ text: "Saved", ok: true });
      onUpdated({ ...user, ...data.user });
    } catch (err) {
      setMsg({ text: err instanceof Error ? err.message : "Could not update user.", ok: false });
    } finally {
      setBusy(false);
      window.setTimeout(() => setMsg(null), 2500);
    }
  }

  return (
    <tr>
      <td>
        <strong>{user.name || "—"}</strong>
        <div className="tiny muted">{user.email}</div>
      </td>
      <td>{user.solvesCount}</td>
      <td>
        <select className="select" value={role} onChange={(e) => setRole(e.target.value)} style={{ minWidth: 96 }}>
          <option value="user">User</option>
          <option value="admin">Admin</option>
        </select>
      </td>
      <td>
        <input
          className="input"
          list="as-plan-ids"
          value={planId}
          onChange={(e) => setPlanId(e.target.value)}
          style={{ minWidth: 110 }}
        />
      </td>
      <td>
        <select className="select" value={planStatus} onChange={(e) => setPlanStatus(e.target.value)} style={{ minWidth: 96 }}>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="expired">Expired</option>
        </select>
      </td>
      <td>
        <input type="date" className="input" value={planExpiresAt} onChange={(e) => setPlanExpiresAt(e.target.value)} />
      </td>
      <td>
        <button type="button" className="btn btn-sm" onClick={() => void save()} disabled={busy}>
          {busy ? "Saving…" : "Save"}
        </button>
        {msg ? (
          <span className={`tiny ${msg.ok ? "" : "badge-danger"}`} style={{ marginLeft: 8, color: msg.ok ? "var(--success)" : "var(--danger)" }}>
            {msg.text}
          </span>
        ) : null}
      </td>
    </tr>
  );
}

export function AdminPanel({
  initialConfig,
  initialUpdatedAt,
  currentUserEmail,
}: {
  initialConfig: AppConfig;
  initialUpdatedAt: string | null;
  currentUserEmail: string;
}) {
  const [config, setConfig] = useState<AppConfig>(initialConfig);
  const [savedJson, setSavedJson] = useState(JSON.stringify(initialConfig));
  const [updatedAt, setUpdatedAt] = useState(initialUpdatedAt);
  const [tab, setTab] = useState<TabKey>("overview");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [usersError, setUsersError] = useState<string | null>(null);

  const dirty = JSON.stringify(config) !== savedJson;

  function patch(updater: (draft: AppConfig) => void) {
    setConfig((prev) => {
      const next = structuredClone(prev);
      updater(next);
      return next;
    });
    setSuccess(null);
    setError(null);
  }

  const loadStats = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/stats");
      if (response.ok) setStats((await response.json()) as AdminStats);
    } catch {
      /* non-critical */
    }
  }, []);

  const loadUsers = useCallback(async () => {
    setUsersError(null);
    try {
      const response = await fetch("/api/admin/users");
      const data = (await response.json().catch(() => ({}))) as { users?: AdminUser[]; error?: string };
      if (!response.ok) throw new Error(data.error || "Could not load users.");
      setUsers(data.users ?? []);
    } catch (err) {
      setUsersError(err instanceof Error ? err.message : "Could not load users.");
    }
  }, []);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  useEffect(() => {
    if (tab === "users" && users === null) void loadUsers();
  }, [tab, users, loadUsers]);

  async function save() {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch("/api/admin/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      const data = (await response.json().catch(() => ({}))) as { config?: AppConfig; updatedAt?: string; error?: string };
      if (!response.ok || !data.config) throw new Error(data.error || "Could not save settings.");
      setConfig(data.config);
      setSavedJson(JSON.stringify(data.config));
      setUpdatedAt(data.updatedAt ?? new Date().toISOString());
      setSuccess("All settings saved.");
      void loadStats();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setSaving(false);
    }
  }

  async function reset() {
    if (!window.confirm("Reset EVERY admin setting back to defaults (everything free/ungated)? This cannot be undone.")) return;
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/config/reset", { method: "POST" });
      const data = (await response.json().catch(() => ({}))) as { config?: AppConfig; updatedAt?: string; error?: string };
      if (!response.ok || !data.config) throw new Error(data.error || "Could not reset settings.");
      setConfig(data.config);
      setSavedJson(JSON.stringify(data.config));
      setUpdatedAt(data.updatedAt ?? new Date().toISOString());
      setSuccess("Settings reset to defaults.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset settings.");
    } finally {
      setSaving(false);
    }
  }

  function addPlan() {
    patch((c) => {
      const index = c.access.plans.length + 1;
      const plan: PlanConfig = {
        id: `plan_${index}`,
        name: `Plan ${index}`,
        priceLabel: "$9.99",
        priceAmount: 9.99,
        interval: "month",
        description: "",
        features: ["Unlimited questions", "Every question type"],
        ctaLabel: "Upgrade",
        ctaUrl: "",
        badge: "",
        highlighted: false,
        active: true,
      };
      c.access.plans.push(plan);
    });
  }

  const planOptions = ["free", ...config.access.plans.map((p) => p.id)];

  return (
    <div className="admin-shell">
      <nav className="admin-nav" aria-label="Admin sections">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            className={tab === t.key ? "active" : ""}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <div className="admin-main">
        {error ? <div className="alert alert-error" role="alert">{error}</div> : null}
        {success ? <div className="alert alert-success" role="status">{success}</div> : null}

        {tab === "overview" ? (
          <>
            <div className="admin-card">
              <h2>Overview</h2>
              <p className="muted small" style={{ marginBottom: 0 }}>
                Signed in as <strong>{currentUserEmail}</strong>. Last settings save:{" "}
                {updatedAt ? new Date(updatedAt).toLocaleString() : "never (using defaults)"}.
              </p>
              <div className="grid grid-4">
                <div className="card stat-card">
                  <div className="stat-value">{stats?.users ?? "—"}</div>
                  <div className="stat-label">Accounts</div>
                </div>
                <div className="card stat-card">
                  <div className="stat-value">{stats?.paidUsers ?? "—"}</div>
                  <div className="stat-label">Active paid-plan users</div>
                </div>
                <div className="card stat-card">
                  <div className="stat-value">{stats?.solves ?? "—"}</div>
                  <div className="stat-label">Total questions solved</div>
                </div>
                <div className="card stat-card">
                  <div className="stat-value">{stats?.solvesToday ?? "—"}</div>
                  <div className="stat-label">Solved today</div>
                </div>
                <div className="card stat-card">
                  <div className="stat-value">{stats ? `${stats.verifiedPercent}%` : "—"}</div>
                  <div className="stat-label">Fact-check verified</div>
                </div>
                <div className="card stat-card">
                  <div className="stat-value">{stats ? `${(stats.avgLatencyMs / 1000).toFixed(1)}s` : "—"}</div>
                  <div className="stat-label">Avg response time</div>
                </div>
                <div className="card stat-card">
                  <div className="stat-value">{stats ? `${Math.round(stats.avgConfidence * 100)}%` : "—"}</div>
                  <div className="stat-label">Avg confidence</div>
                </div>
                <div className="card stat-card">
                  <div className="stat-value">{stats?.admins ?? "—"}</div>
                  <div className="stat-label">Administrators</div>
                </div>
              </div>
            </div>

            <div className="admin-card">
              <h2>Quick controls</h2>
              <SwitchRow
                label="Maintenance mode"
                helper="Temporarily pause all solves and show a maintenance message."
                checked={config.advanced.maintenanceMode}
                onChange={(v) => patch((c) => { c.advanced.maintenanceMode = v; })}
              />
              <SwitchRow
                label="Independent verification"
                helper="Run the verifier model + web search + calculator checks before delivering answers."
                checked={config.intelligence.verificationEnabled}
                onChange={(v) => patch((c) => { c.intelligence.verificationEnabled = v; })}
              />
              <SwitchRow
                label="Pricing & paywall"
                helper="When off, every feature is free and ungated for everyone. When on, Access mode + Free tier + Paywall rules apply."
                checked={config.access.paywall.enabled}
                onChange={(v) => patch((c) => { c.access.paywall.enabled = v; })}
              />
              <div className="row small muted">
                <span>Access mode: <strong>{config.access.mode}</strong></span>
                <span>·</span>
                <span>Paywall sensitivity: <strong>{config.access.paywall.sensitivity}%</strong></span>
                <span>·</span>
                <span>Free daily limit: <strong>{config.access.freeTier.dailyQuestionLimit < 0 ? "Unlimited" : config.access.freeTier.dailyQuestionLimit}</strong></span>
              </div>
            </div>
          </>
        ) : null}

        {tab === "branding" ? (
          <>
            <div className="admin-card">
              <h2>Branding</h2>
              <div className="form-grid">
                <Field label="Product name">
                  <input
                    className="input"
                    value={config.branding.productName}
                    onChange={(e) => patch((c) => { c.branding.productName = e.target.value; })}
                  />
                </Field>
                <Field label="Platform name">
                  <input
                    className="input"
                    value={config.branding.platformName}
                    onChange={(e) => patch((c) => { c.branding.platformName = e.target.value; })}
                  />
                </Field>
                <Field label="Company name">
                  <input
                    className="input"
                    value={config.branding.companyName}
                    onChange={(e) => patch((c) => { c.branding.companyName = e.target.value; })}
                  />
                </Field>
                <Field label="Support email">
                  <input
                    className="input"
                    value={config.branding.supportEmail}
                    onChange={(e) => patch((c) => { c.branding.supportEmail = e.target.value; })}
                  />
                </Field>
              </div>
              <Field label="Tagline">
                <input
                  className="input"
                  value={config.branding.tagline}
                  onChange={(e) => patch((c) => { c.branding.tagline = e.target.value; })}
                />
              </Field>
              <Field label="Footer note">
                <textarea
                  className="textarea"
                  rows={2}
                  value={config.branding.footerNote}
                  onChange={(e) => patch((c) => { c.branding.footerNote = e.target.value; })}
                />
              </Field>
            </div>

            <div className="admin-card">
              <h2>Announcement banner</h2>
              <SwitchRow
                label="Show announcement banner"
                helper="Displays across the site header for all signed-in and signed-out visitors."
                checked={config.branding.announcement.enabled}
                onChange={(v) => patch((c) => { c.branding.announcement.enabled = v; })}
              />
              <Field label="Message">
                <input
                  className="input"
                  value={config.branding.announcement.message}
                  onChange={(e) => patch((c) => { c.branding.announcement.message = e.target.value; })}
                />
              </Field>
              <div className="form-grid">
                <Field label="Link label (optional)">
                  <input
                    className="input"
                    value={config.branding.announcement.linkLabel}
                    onChange={(e) => patch((c) => { c.branding.announcement.linkLabel = e.target.value; })}
                  />
                </Field>
                <Field label="Link URL (optional)">
                  <input
                    className="input"
                    value={config.branding.announcement.linkUrl}
                    onChange={(e) => patch((c) => { c.branding.announcement.linkUrl = e.target.value; })}
                  />
                </Field>
              </div>
            </div>
          </>
        ) : null}

        {tab === "access" ? (
          <>
            <div className="admin-card">
              <h2>Access model</h2>
              <Field
                label="Access mode"
                helper="free = everything free and ungated (paywall settings below are ignored). freemium = free tier limits + upgrade prompts apply. paid = a paid plan is required to solve questions. Freemium and paid only take effect when “Pricing & paywall” is enabled."
              >
                <select
                  className="select"
                  value={config.access.mode}
                  onChange={(e) =>
                    patch((c) => { c.access.mode = e.target.value as AppConfig["access"]["mode"]; })
                  }
                >
                  <option value="free">Free — everything free & ungated</option>
                  <option value="freemium">Freemium — free tier + paid plans</option>
                  <option value="paid">Paid — paid plan required</option>
                </select>
              </Field>
            </div>

            <div className="admin-card">
              <h2>Paywall & upgrade prompts</h2>
              <SwitchRow
                label="Enable paywall / upgrade system"
                helper="Master switch for limits, nudges and upgrade walls."
                checked={config.access.paywall.enabled}
                onChange={(v) => patch((c) => { c.access.paywall.enabled = v; })}
              />
              <div className="form-grid">
                <RangeRow
                  label="Paywall sensitivity"
                  helper="0 = only show a nudge once the limit is reached. 100 = show upgrade nudges immediately after the first solve. Higher = more aggressive prompting."
                  value={config.access.paywall.sensitivity}
                  min={0}
                  max={100}
                  step={5}
                  format={(v) => `${v}%`}
                  onChange={(v) => patch((c) => { c.access.paywall.sensitivity = v; })}
                />
                <Field label="Enforcement" helper="soft = warn but still allow. hard = block once the free limit is reached.">
                  <select
                    className="select"
                    value={config.access.paywall.enforcement}
                    onChange={(e) =>
                      patch((c) => { c.access.paywall.enforcement = e.target.value as "soft" | "hard"; })
                    }
                  >
                    <option value="hard">Hard — block at limit</option>
                    <option value="soft">Soft — nudge only</option>
                  </select>
                </Field>
              </div>
              <div className="form-grid">
                <Field label="Upgrade / checkout URL" helper="Link used by upgrade buttons (e.g. your GHL/Stripe checkout). Falls back to the first active plan's CTA URL.">
                  <input
                    className="input"
                    placeholder="https://..."
                    value={config.access.paywall.upgradeUrl}
                    onChange={(e) => patch((c) => { c.access.paywall.upgradeUrl = e.target.value; })}
                  />
                </Field>
                <Field label="CTA button label">
                  <input
                    className="input"
                    value={config.access.paywall.wallCtaLabel}
                    onChange={(e) => patch((c) => { c.access.paywall.wallCtaLabel = e.target.value; })}
                  />
                </Field>
              </div>
              <div className="form-grid">
                <Field label="Wall title">
                  <input
                    className="input"
                    value={config.access.paywall.wallTitle}
                    onChange={(e) => patch((c) => { c.access.paywall.wallTitle = e.target.value; })}
                  />
                </Field>
                <Field label="Dismiss label">
                  <input
                    className="input"
                    value={config.access.paywall.wallDismissLabel}
                    onChange={(e) => patch((c) => { c.access.paywall.wallDismissLabel = e.target.value; })}
                  />
                </Field>
              </div>
              <Field label="Wall message">
                <textarea
                  className="textarea"
                  rows={2}
                  value={config.access.paywall.wallMessage}
                  onChange={(e) => patch((c) => { c.access.paywall.wallMessage = e.target.value; })}
                />
              </Field>
              <SwitchRow
                label="Show upgrade banner / nudge"
                helper="When sensitivity threshold is crossed, include a nudge in responses."
                checked={config.access.paywall.showUpgradeBanner}
                onChange={(v) => patch((c) => { c.access.paywall.showUpgradeBanner = v; })}
              />
              <Field label="Banner message">
                <input
                  className="input"
                  value={config.access.paywall.bannerMessage}
                  onChange={(e) => patch((c) => { c.access.paywall.bannerMessage = e.target.value; })}
                />
              </Field>
              <SwitchRow
                label="Free trial"
                helper="Optional trial controls for future billing integration."
                checked={config.access.paywall.trialEnabled}
                onChange={(v) => patch((c) => { c.access.paywall.trialEnabled = v; })}
              />
              {config.access.paywall.trialEnabled ? (
                <div className="form-grid">
                  <Field label="Trial days">
                    <input
                      className="input"
                      type="number"
                      min={0}
                      value={config.access.paywall.trialDays}
                      onChange={(e) => patch((c) => { c.access.paywall.trialDays = Number(e.target.value) || 0; })}
                    />
                  </Field>
                  <Field label="Trial questions">
                    <input
                      className="input"
                      type="number"
                      min={0}
                      value={config.access.paywall.trialQuestions}
                      onChange={(e) => patch((c) => { c.access.paywall.trialQuestions = Number(e.target.value) || 0; })}
                    />
                  </Field>
                </div>
              ) : null}
            </div>

            <div className="admin-card">
              <h2>Free tier limits</h2>
              <Field
                label="Daily question limit"
                helper="Use -1 for unlimited (fully free). Applies only to non-paid, non-admin users when the paywall is enabled."
              >
                <div className="row">
                  <input
                    className="input"
                    type="number"
                    min={-1}
                    style={{ maxWidth: 180 }}
                    value={config.access.freeTier.dailyQuestionLimit}
                    onChange={(e) =>
                      patch((c) => { c.access.freeTier.dailyQuestionLimit = Math.max(-1, Number(e.target.value) || 0); })
                    }
                  />
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => patch((c) => { c.access.freeTier.dailyQuestionLimit = -1; })}
                  >
                    Set unlimited
                  </button>
                </div>
              </Field>
              <Field label="Study modes included in free tier">
                <div className="row">
                  {STUDY_MODES.map((m) => (
                    <label key={m} className="row small" style={{ gap: 6 }}>
                      <input
                        type="checkbox"
                        checked={config.access.freeTier.allowedModes.includes(m)}
                        onChange={(e) =>
                          patch((c) => {
                            const set = new Set(c.access.freeTier.allowedModes);
                            if (e.target.checked) set.add(m);
                            else set.delete(m);
                            c.access.freeTier.allowedModes = STUDY_MODES.filter((x) => set.has(x));
                          })
                        }
                      />
                      {STUDY_MODE_LABELS[m]}
                    </label>
                  ))}
                </div>
              </Field>
              <SwitchRow
                label="Free tier: image questions"
                checked={config.access.freeTier.allowImages}
                onChange={(v) => patch((c) => { c.access.freeTier.allowImages = v; })}
              />
              <SwitchRow
                label="Free tier: follow-up questions"
                checked={config.access.freeTier.allowFollowUps}
                onChange={(v) => patch((c) => { c.access.freeTier.allowFollowUps = v; })}
              />
              <SwitchRow
                label="Free tier: save history"
                checked={config.access.freeTier.allowHistory}
                onChange={(v) => patch((c) => { c.access.freeTier.allowHistory = v; })}
              />
            </div>

            <div className="admin-card">
              <div className="between">
                <h2>Plans & pricing</h2>
                <button type="button" className="btn btn-sm btn-primary" onClick={addPlan}>
                  + Add plan
                </button>
              </div>
              <p className="muted small" style={{ marginBottom: 0 }}>
                Plans are shown on the landing page and used for upgrade links and user plan assignment. Leave empty when
                everything is free.
              </p>
              {config.access.plans.length === 0 ? (
                <p className="muted small">No paid plans configured — the app is free and ungated.</p>
              ) : null}
              {config.access.plans.map((plan, i) => (
                <div className="plan-editor" key={`${plan.id}-${i}`}>
                  <div className="plan-editor-head">
                    <strong>{plan.name || plan.id}</strong>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => patch((c) => { c.access.plans.splice(i, 1); })}
                    >
                      Remove plan
                    </button>
                  </div>
                  <div className="form-grid">
                    <Field label="Plan ID">
                      <input
                        className="input"
                        value={plan.id}
                        onChange={(e) => patch((c) => { c.access.plans[i]!.id = e.target.value; })}
                      />
                    </Field>
                    <Field label="Display name">
                      <input
                        className="input"
                        value={plan.name}
                        onChange={(e) => patch((c) => { c.access.plans[i]!.name = e.target.value; })}
                      />
                    </Field>
                    <Field label="Price label">
                      <input
                        className="input"
                        value={plan.priceLabel}
                        onChange={(e) => patch((c) => { c.access.plans[i]!.priceLabel = e.target.value; })}
                      />
                    </Field>
                    <Field label="Price amount (number)">
                      <input
                        className="input"
                        type="number"
                        min={0}
                        step="0.01"
                        value={plan.priceAmount}
                        onChange={(e) => patch((c) => { c.access.plans[i]!.priceAmount = Number(e.target.value) || 0; })}
                      />
                    </Field>
                    <Field label="Billing interval">
                      <select
                        className="select"
                        value={plan.interval}
                        onChange={(e) => patch((c) => { c.access.plans[i]!.interval = e.target.value as PlanConfig["interval"]; })}
                      >
                        <option value="week">Week</option>
                        <option value="month">Month</option>
                        <option value="semester">Semester</option>
                        <option value="year">Year</option>
                        <option value="one_time">One time</option>
                        <option value="lifetime">Lifetime</option>
                      </select>
                    </Field>
                    <Field label="Badge (optional)">
                      <input
                        className="input"
                        placeholder="MOST POPULAR"
                        value={plan.badge}
                        onChange={(e) => patch((c) => { c.access.plans[i]!.badge = e.target.value; })}
                      />
                    </Field>
                    <Field label="Button label">
                      <input
                        className="input"
                        value={plan.ctaLabel}
                        onChange={(e) => patch((c) => { c.access.plans[i]!.ctaLabel = e.target.value; })}
                      />
                    </Field>
                    <Field label="Checkout / CTA URL" helper="Where the upgrade button sends users (GHL order form, Stripe payment link, etc.).">
                      <input
                        className="input"
                        placeholder="https://..."
                        value={plan.ctaUrl}
                        onChange={(e) => patch((c) => { c.access.plans[i]!.ctaUrl = e.target.value; })}
                      />
                    </Field>
                  </div>
                  <Field label="Short description">
                    <input
                      className="input"
                      value={plan.description}
                      onChange={(e) => patch((c) => { c.access.plans[i]!.description = e.target.value; })}
                    />
                  </Field>
                  <Field label="Features (one per line)">
                    <textarea
                      className="textarea"
                      rows={4}
                      value={plan.features.join("\n")}
                      onChange={(e) =>
                        patch((c) => {
                          c.access.plans[i]!.features = e.target.value.split("\n").map((s) => s.trim()).filter(Boolean);
                        })
                      }
                    />
                  </Field>
                  <div className="row">
                    <SwitchRow
                      label="Highlighted plan"
                      checked={plan.highlighted}
                      onChange={(v) => patch((c) => { c.access.plans[i]!.highlighted = v; })}
                    />
                    <SwitchRow
                      label="Active (visible)"
                      checked={plan.active}
                      onChange={(v) => patch((c) => { c.access.plans[i]!.active = v; })}
                    />
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : null}

        {tab === "intelligence" ? (
          <>
            <div className="admin-card">
              <h2>Models</h2>
              <p className="helper" style={{ margin: 0 }}>
                Vercel AI Gateway model IDs. Suggested cheap-but-strong set: solver google/gemini-3.5-flash-lite · verifier
                anthropic/claude-haiku-5.5 · escalation google/gemini-3.8-flash.
              </p>
              <div className="form-grid">
                <Field label="Solver model" helper="First-pass model. Needs vision + structured JSON output.">
                  <input
                    className="input"
                    value={config.intelligence.solverModel}
                    onChange={(e) => patch((c) => { c.intelligence.solverModel = e.target.value; })}
                  />
                </Field>
                <Field label="Verifier model" helper="Independent fact-checker — best when it's a different model family.">
                  <input
                    className="input"
                    value={config.intelligence.verifierModel}
                    onChange={(e) => patch((c) => { c.intelligence.verifierModel = e.target.value; })}
                  />
                </Field>
                <Field label="Escalation model" helper="Used to re-solve when the verifier rejects (or strict-mode unverified).">
                  <input
                    className="input"
                    value={config.intelligence.escalationModel}
                    onChange={(e) => patch((c) => { c.intelligence.escalationModel = e.target.value; })}
                  />
                </Field>
              </div>
              <div className="form-grid">
                <RangeRow
                  label="Creativity (temperature)"
                  helper="Lower = more deterministic. 0.1 is recommended for math and facts."
                  value={config.intelligence.temperature}
                  min={0}
                  max={1}
                  step={0.05}
                  format={(v) => v.toFixed(2)}
                  onChange={(v) => patch((c) => { c.intelligence.temperature = v; })}
                />
                <Field label="Max output tokens">
                  <input
                    className="input"
                    type="number"
                    min={256}
                    max={16000}
                    value={config.intelligence.maxTokens}
                    onChange={(e) => patch((c) => { c.intelligence.maxTokens = Math.max(256, Number(e.target.value) || 4000); })}
                  />
                </Field>
                <RangeRow
                  label="Minimum confidence threshold"
                  helper="Verified answers below this confidence get an extra warning note."
                  value={config.intelligence.confidenceThreshold}
                  min={0}
                  max={1}
                  step={0.05}
                  format={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => patch((c) => { c.intelligence.confidenceThreshold = v; })}
                />
              </div>
            </div>

            <div className="admin-card">
              <h2>Verification & grounding</h2>
              <SwitchRow
                label="Independent verification enabled"
                helper="Run the verifier model after the solver."
                checked={config.intelligence.verificationEnabled}
                onChange={(v) => patch((c) => { c.intelligence.verificationEnabled = v; })}
              />
              <div className="form-grid">
                <Field label="Verification strictness" helper="strict also escalates when the verifier returns unverified.">
                  <select
                    className="select"
                    value={config.intelligence.verificationStrictness}
                    onChange={(e) =>
                      patch((c) => {
                        c.intelligence.verificationStrictness = e.target.value as AppConfig["intelligence"]["verificationStrictness"];
                      })
                    }
                  >
                    <option value="relaxed">Relaxed</option>
                    <option value="balanced">Balanced</option>
                    <option value="strict">Strict</option>
                  </select>
                </Field>
                <Field label="Web search provider" helper="auto picks Tavily → Brave → DuckDuckGo → Wikipedia based on available keys.">
                  <select
                    className="select"
                    value={config.intelligence.searchProvider}
                    onChange={(e) =>
                      patch((c) => {
                        c.intelligence.searchProvider = e.target.value as AppConfig["intelligence"]["searchProvider"];
                      })
                    }
                  >
                    <option value="auto">Auto</option>
                    <option value="tavily">Tavily</option>
                    <option value="brave">Brave Search</option>
                    <option value="duckduckgo">DuckDuckGo</option>
                    <option value="wikipedia">Wikipedia</option>
                    <option value="none">None (no web grounding)</option>
                  </select>
                </Field>
                <Field label="Max search queries per question">
                  <input
                    className="input"
                    type="number"
                    min={0}
                    max={5}
                    value={config.intelligence.maxSearchQueries}
                    onChange={(e) =>
                      patch((c) => { c.intelligence.maxSearchQueries = Math.min(5, Math.max(0, Number(e.target.value) || 0)); })
                    }
                  />
                </Field>
                <Field label="Search results per query">
                  <input
                    className="input"
                    type="number"
                    min={1}
                    max={5}
                    value={config.intelligence.searchResultsPerQuery}
                    onChange={(e) =>
                      patch((c) => { c.intelligence.searchResultsPerQuery = Math.min(5, Math.max(1, Number(e.target.value) || 3)); })
                    }
                  />
                </Field>
                <Field label="Max calculator checks per question">
                  <input
                    className="input"
                    type="number"
                    min={0}
                    max={10}
                    value={config.intelligence.maxMathChecks}
                    onChange={(e) =>
                      patch((c) => { c.intelligence.maxMathChecks = Math.min(10, Math.max(0, Number(e.target.value) || 0)); })
                    }
                  />
                </Field>
              </div>
              <SwitchRow
                label="Escalate on rejection"
                helper="Re-solve with the escalation model when the verifier rejects the draft."
                checked={config.intelligence.escalateOnRejection}
                onChange={(v) => patch((c) => { c.intelligence.escalateOnRejection = v; })}
              />
              <SwitchRow
                label="Deliver unverified answers"
                helper="When off, answers the verifier can't confirm are refused instead of shown with a warning."
                checked={config.intelligence.allowUnverifiedDelivery}
                onChange={(v) => patch((c) => { c.intelligence.allowUnverifiedDelivery = v; })}
              />
            </div>

            <div className="admin-card">
              <h2>Display & prompting</h2>
              <SwitchRow
                label="Show sources"
                checked={config.intelligence.showSources}
                onChange={(v) => patch((c) => { c.intelligence.showSources = v; })}
              />
              <SwitchRow
                label="Show confidence score"
                checked={config.intelligence.showConfidence}
                onChange={(v) => patch((c) => { c.intelligence.showConfidence = v; })}
              />
              <SwitchRow
                label="Show model names"
                checked={config.intelligence.showModelNames}
                onChange={(v) => patch((c) => { c.intelligence.showModelNames = v; })}
              />
              <div className="form-grid">
                <Field label="Explanation detail">
                  <select
                    className="select"
                    value={config.intelligence.explanationDetail}
                    onChange={(e) =>
                      patch((c) => {
                        c.intelligence.explanationDetail = e.target.value as AppConfig["intelligence"]["explanationDetail"];
                      })
                    }
                  >
                    <option value="concise">Concise</option>
                    <option value="standard">Standard</option>
                    <option value="detailed">Detailed</option>
                  </select>
                </Field>
              </div>
              <SwitchRow
                label="Practice mode hints first"
                checked={config.intelligence.practiceModeHintsFirst}
                onChange={(v) => patch((c) => { c.intelligence.practiceModeHintsFirst = v; })}
              />
              <Field label="Custom solver system prompt" helper="Leave empty to use the built-in Adaptive Scholar solver prompt.">
                <textarea
                  className="textarea"
                  rows={5}
                  placeholder="Leave empty to use the built-in solver prompt…"
                  value={config.intelligence.solverSystemPrompt}
                  onChange={(e) => patch((c) => { c.intelligence.solverSystemPrompt = e.target.value; })}
                />
              </Field>
              <Field label="Custom verifier system prompt" helper="Leave empty to use the built-in fact-checker prompt.">
                <textarea
                  className="textarea"
                  rows={5}
                  placeholder="Leave empty to use the built-in verifier prompt…"
                  value={config.intelligence.verifierSystemPrompt}
                  onChange={(e) => patch((c) => { c.intelligence.verifierSystemPrompt = e.target.value; })}
                />
              </Field>
            </div>
          </>
        ) : null}

        {tab === "features" ? (
          <>
            <div className="admin-card">
              <h2>Features</h2>
              <SwitchRow label="Study Mode" helper="Full step-by-step explanation with sources." checked={config.features.studyModeEnabled} onChange={(v) => patch((c) => { c.features.studyModeEnabled = v; })} />
              <SwitchRow label="Quick Answer mode" helper="Short answer with brief reasoning." checked={config.features.quickModeEnabled} onChange={(v) => patch((c) => { c.features.quickModeEnabled = v; })} />
              <SwitchRow label="Practice Mode" helper="Hints first — answer revealed when the student is ready." checked={config.features.practiceModeEnabled} onChange={(v) => patch((c) => { c.features.practiceModeEnabled = v; })} />
              <SwitchRow label="Image / diagram questions" checked={config.features.imagesEnabled} onChange={(v) => patch((c) => { c.features.imagesEnabled = v; })} />
              <SwitchRow label="Follow-up questions" checked={config.features.followUpsEnabled} onChange={(v) => patch((c) => { c.features.followUpsEnabled = v; })} />
              <SwitchRow label="Save solution history" checked={config.features.historyEnabled} onChange={(v) => patch((c) => { c.features.historyEnabled = v; })} />
              <SwitchRow label="Web study workspace" checked={config.features.webWorkspaceEnabled} onChange={(v) => patch((c) => { c.features.webWorkspaceEnabled = v; })} />
              <SwitchRow label="Chrome extension connection" checked={config.features.extensionEnabled} onChange={(v) => patch((c) => { c.features.extensionEnabled = v; })} />
              <SwitchRow label="Allow new sign-ups" checked={config.features.allowSignups} onChange={(v) => patch((c) => { c.features.allowSignups = v; })} />
            </div>

            <div className="admin-card">
              <h2>Safety limits</h2>
              <div className="form-grid">
                <Field label="Max question characters">
                  <input className="input" type="number" min={500} max={50000} value={config.limits.maxQuestionChars} onChange={(e) => patch((c) => { c.limits.maxQuestionChars = Number(e.target.value) || 20000; })} />
                </Field>
                <Field label="Max answer choices">
                  <input className="input" type="number" min={1} max={50} value={config.limits.maxOptions} onChange={(e) => patch((c) => { c.limits.maxOptions = Number(e.target.value) || 20; })} />
                </Field>
                <Field label="Max images per question">
                  <input className="input" type="number" min={0} max={10} value={config.limits.maxImagesPerQuestion} onChange={(e) => patch((c) => { c.limits.maxImagesPerQuestion = Number(e.target.value) || 0; })} />
                </Field>
                <Field label="Max image size (MB)">
                  <input className="input" type="number" min={1} max={25} value={config.limits.maxImageMB} onChange={(e) => patch((c) => { c.limits.maxImageMB = Number(e.target.value) || 8; })} />
                </Field>
                <Field label="Rate limit (requests per minute per user)" helper="0 = disabled. This is abuse protection, not a usage quota.">
                  <input className="input" type="number" min={0} max={10000} value={config.limits.rateLimitPerMinute} onChange={(e) => patch((c) => { c.limits.rateLimitPerMinute = Math.max(0, Number(e.target.value) || 0); })} />
                </Field>
              </div>
            </div>
          </>
        ) : null}

        {tab === "users" ? (
          <div className="admin-card">
            <div className="between">
              <h2>Users & plans</h2>
              <button type="button" className="btn btn-sm" onClick={() => void loadUsers()}>
                Refresh
              </button>
            </div>
            <p className="muted small" style={{ marginBottom: 0 }}>
              Promote/demote admins and assign paid plans manually. Users on any active non-“free” plan bypass free-tier
              limits.
            </p>
            {usersError ? <div className="alert alert-error">{usersError}</div> : null}
            <datalist id="as-plan-ids">
              {planOptions.map((id) => (
                <option key={id} value={id} />
              ))}
            </datalist>
            {users === null ? (
              <p className="muted small">Loading users…</p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Solves</th>
                      <th>Role</th>
                      <th>Plan ID</th>
                      <th>Plan status</th>
                      <th>Expires</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <UserRowEditor
                        key={u.id}
                        user={u}
                        planOptions={planOptions}
                        onUpdated={(next) => setUsers((prev) => (prev ? prev.map((x) => (x.id === next.id ? { ...x, ...next } : x)) : prev))}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}

        {tab === "advanced" ? (
          <>
            <div className="admin-card">
              <h2>Maintenance</h2>
              <SwitchRow
                label="Maintenance mode"
                helper="Blocks solves with HTTP 503 and shows the message below."
                checked={config.advanced.maintenanceMode}
                onChange={(v) => patch((c) => { c.advanced.maintenanceMode = v; })}
              />
              <Field label="Maintenance message">
                <textarea
                  className="textarea"
                  rows={2}
                  value={config.advanced.maintenanceMessage}
                  onChange={(e) => patch((c) => { c.advanced.maintenanceMessage = e.target.value; })}
                />
              </Field>
            </div>
            <div className="admin-card">
              <h2>Reset</h2>
              <p className="muted small" style={{ marginBottom: 0 }}>
                Reset every setting (branding, access/pricing, intelligence, features, limits) back to the defaults:
                everything free and ungated.
              </p>
              <div>
                <button type="button" className="btn btn-danger" onClick={() => void reset()} disabled={saving}>
                  Reset all settings to defaults
                </button>
              </div>
            </div>
          </>
        ) : null}

        <div className="admin-savebar">
          <span className="small muted">
            {dirty ? "You have unsaved changes." : success || "All changes saved."}
          </span>
          <div className="row">
            <button type="button" className="btn btn-sm" onClick={() => { setConfig(JSON.parse(savedJson) as AppConfig); setError(null); setSuccess(null); }} disabled={!dirty || saving}>
              Discard
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => void save()} disabled={!dirty || saving}>
              {saving ? "Saving…" : "Save changes"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
