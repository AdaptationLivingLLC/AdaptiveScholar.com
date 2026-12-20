import type { StudyMode } from "@adaptive-scholar/shared/types";
import { detectSite } from "../content/adapters";
import { logoSvg } from "../shared/logo";
import type { BackgroundRequest, BackgroundResponse, StoredState } from "../shared/messages";

const app = document.getElementById("app")!;

const STAR_SVG =
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.1 8.6 22 9.5 17 14.4 18.2 21.3 12 18 5.8 21.3 7 14.4 2 9.5 8.9 8.6 12 2"/></svg>';
const SHARE_SVG =
  '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.6" y1="13.5" x2="15.4" y2="17.5"/><line x1="15.4" y1="6.5" x2="8.6" y2="10.5"/></svg>';

let state: StoredState | null = null;
let tabSite = { id: "none", displayName: "This page", supported: false };
let feedback: { text: string; kind: "ok" | "error" } | null = null;
let busy = false;
let draftApiBase = "";
let draftCode = "";

function send<T>(request: BackgroundRequest): Promise<BackgroundResponse<T>> {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(request, (response: BackgroundResponse<T> | undefined) => {
      if (chrome.runtime.lastError) {
        resolve({ ok: false, error: chrome.runtime.lastError.message });
      } else {
        resolve(response ?? { ok: false, error: "No response from the extension background worker." });
      }
    });
  });
}

const MODES: Array<{ id: StudyMode; title: string; desc: string }> = [
  { id: "study", title: "Study Mode", desc: "Full steps, answer, confidence, and sources" },
  { id: "quick", title: "Quick Answer", desc: "Short answer with brief reasoning" },
  { id: "practice", title: "Practice Mode", desc: "Hints first — reveal answer when ready" },
];

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function statusInfo(): { label: string; ok: boolean } {
  if (!state) return { label: "Loading…", ok: false };
  if (!tabSite.supported) return { label: "Not an LMS page", ok: false };
  if (state.disabledSites.includes(tabSite.id)) return { label: `Paused on ${tabSite.displayName}`, ok: false };
  return { label: `Connected to page`, ok: true };
}

function render(): void {
  app.replaceChildren();
  if (!state) {
    app.appendChild(el("div", "muted", "Loading Adaptive Scholar…"));
    return;
  }
  const current = state;
  const root = el("div", "popup");

  // ---- Top bar: logo, title, status, site toggle ----
  const topbar = el("div", "topbar");
  const avatar = el("div", "avatar");
  avatar.innerHTML = logoSvg(32);
  topbar.appendChild(avatar);

  const titleWrap = el("div", "title-wrap");
  titleWrap.appendChild(el("div", "title", "Adaptive Scholar"));
  const info = statusInfo();
  const statusLine = el("div", `status-line${info.ok ? " ok" : ""}`);
  statusLine.appendChild(el("span", "status-dot"));
  statusLine.appendChild(el("span", undefined, info.label));
  titleWrap.appendChild(statusLine);
  topbar.appendChild(titleWrap);

  if (tabSite.supported) {
    const enabled = !current.disabledSites.includes(tabSite.id);
    const toggle = el("button", `toggle${enabled ? " on" : ""}`);
    toggle.type = "button";
    toggle.setAttribute("role", "switch");
    toggle.setAttribute("aria-checked", String(enabled));
    toggle.setAttribute("aria-label", `Enable Adaptive Scholar on ${tabSite.displayName}`);
    toggle.title = enabled ? "Enabled on this site" : "Paused on this site";
    toggle.addEventListener("click", async () => {
      const res = await send<StoredState>({ type: "AS_TOGGLE_SITE", siteId: tabSite.id });
      if (res.data) state = res.data;
      render();
    });
    topbar.appendChild(toggle);
  }
  root.appendChild(topbar);

  if (feedback) root.appendChild(el("div", `alert ${feedback.kind}`, feedback.text));

  // ---- Account ----
  if (current.token && current.user) {
    const account = el("div", "glass-card account-card");
    const infoWrap = el("div");
    infoWrap.appendChild(el("div", "small", `Signed in as ${current.user.name || current.user.email}`));
    infoWrap.appendChild(el("div", "email", current.user.email));
    account.appendChild(infoWrap);
    const signOut = el("button", "btn btn-sm", "Sign out");
    signOut.type = "button";
    signOut.addEventListener("click", async () => {
      const res = await send<StoredState>({ type: "AS_LOGOUT" });
      if (res.data) state = res.data;
      feedback = { text: "Signed out.", kind: "ok" };
      render();
    });
    account.appendChild(signOut);
    root.appendChild(account);
  } else {
    const connect = el("div", "glass-card");
    connect.appendChild(el("div", "metric-label", "Connect your account"));
    connect.appendChild(
      el("div", "sub", "Generate a one-time connect code on the Extension page of the web app, then paste it here."),
    );
    const codeInput = el("input", "input");
    codeInput.placeholder = "XXXX-XXXX";
    codeInput.value = draftCode;
    codeInput.style.marginTop = "9px";
    codeInput.addEventListener("input", () => (draftCode = codeInput.value));
    connect.appendChild(codeInput);

    const connectBtn = el("button", "btn btn-primary", busy ? "Connecting…" : "Connect extension");
    connectBtn.type = "button";
    connectBtn.disabled = busy;
    connectBtn.addEventListener("click", async () => {
      if (!draftCode.trim()) {
        feedback = { text: "Enter the connect code from the web app first.", kind: "error" };
        render();
        return;
      }
      busy = true;
      render();
      const res = await send<StoredState>({
        type: "AS_CONNECT",
        code: draftCode,
        apiBase: draftApiBase || current.apiBase,
      });
      busy = false;
      if (res.ok && res.data) {
        state = res.data;
        draftCode = "";
        feedback = { text: "Connected! You can start studying.", kind: "ok" };
      } else {
        feedback = { text: res.error || "Could not connect.", kind: "error" };
      }
      render();
    });
    connect.appendChild(connectBtn);
    root.appendChild(connect);
  }

  // ---- Stats / access cards (ungated: no plan limits) ----
  const today = new Date().toISOString().slice(0, 10);
  const solvedToday = current.solvesDate === today ? current.solvesToday : 0;
  const statCard = el("div", "glass-card");
  const statRow = el("div", "metric-row");
  statRow.appendChild(el("div", "metric-label", "Questions solved today"));
  statRow.appendChild(el("div", "metric-value", String(solvedToday)));
  statCard.appendChild(statRow);
  const bar = el("div", "bar");
  const fill = el("span");
  fill.style.width = `${Math.min(100, 18 + solvedToday * 12)}%`;
  bar.appendChild(fill);
  statCard.appendChild(bar);
  statCard.appendChild(el("div", "sub", "Unlimited questions — always free"));
  root.appendChild(statCard);

  const accessCard = el("div", "glass-card metric-row");
  accessCard.appendChild(el("div", "metric-label", "Access"));
  accessCard.appendChild(el("span", "plan-pill", "Free · All features"));
  root.appendChild(accessCard);

  // ---- Feature highlight card (replaces upsell card; no paywalls) ----
  const feature = el("button", "feature-card");
  feature.type = "button";
  const featureIcon = el("span", "feature-icon");
  featureIcon.innerHTML = STAR_SVG;
  feature.appendChild(featureIcon);
  const featureText = el("span", "feature-text");
  featureText.appendChild(el("strong", undefined, "Fact-checked answers"));
  featureText.appendChild(el("span", undefined, "Independent verifier + live sources"));
  feature.appendChild(featureText);
  feature.appendChild(el("span", "chev", "›"));
  feature.addEventListener("click", () => void chrome.tabs.create({ url: `${current.apiBase}/study` }));
  root.appendChild(feature);

  // ---- Study modes ----
  root.appendChild(el("div", "section-label", "Study Mode"));
  const modeList = el("div", "mode-list");
  for (const m of MODES) {
    const card = el("button", `mode-card${current.mode === m.id ? " active" : ""}`);
    card.type = "button";
    card.setAttribute("role", "radio");
    card.setAttribute("aria-checked", String(current.mode === m.id));
    card.appendChild(el("span", "radio-dot"));
    const text = el("span");
    text.appendChild(el("div", "mode-title", m.title));
    text.appendChild(el("div", "mode-desc", m.desc));
    card.appendChild(text);
    card.addEventListener("click", async () => {
      const res = await send<StoredState>({ type: "AS_SET_MODE", mode: m.id });
      if (res.data) state = res.data;
      render();
    });
    modeList.appendChild(card);
  }
  root.appendChild(modeList);

  // ---- Share row ----
  const share = el("button", "mode-card");
  share.type = "button";
  const shareIcon = el("span", undefined);
  shareIcon.innerHTML = SHARE_SVG;
  shareIcon.style.color = "#7dd3fc";
  share.appendChild(shareIcon);
  const shareText = el("span", "mode-title");
  shareText.style.fontSize = "14px";
  shareText.style.flex = "1";
  shareText.textContent = "Share Adaptive Scholar";
  share.appendChild(shareText);
  share.appendChild(el("span", "chev", "→"));
  share.addEventListener("click", async () => {
    const url = current.apiBase;
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: "Adaptive Scholar", text: "Understand any question — step by step.", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      feedback = { text: "Share link copied to clipboard!", kind: "ok" };
    } catch {
      feedback = { text: url, kind: "ok" };
    }
    render();
  });
  root.appendChild(share);

  // ---- Primary CTA ----
  const openBtn = el("button", "cta", "Open side panel");
  openBtn.type = "button";
  openBtn.addEventListener("click", async () => {
    try {
      const win = await chrome.windows.getCurrent();
      if (win.id) await chrome.sidePanel.open({ windowId: win.id });
      window.close();
    } catch {
      feedback = { text: "Could not open the side panel. Try Cmd/Ctrl+Shift+Y.", kind: "error" };
      render();
    }
  });
  root.appendChild(openBtn);

  // ---- Mini links ----
  const links = el("div", "mini-links");
  const mkLink = (label: string, path: string) => {
    const b = el("button", undefined, label);
    b.type = "button";
    b.addEventListener("click", () => void chrome.tabs.create({ url: `${current.apiBase}${path}` }));
    return b;
  };
  links.appendChild(mkLink("Dashboard", "/dashboard"));
  links.appendChild(mkLink("Connect page", "/extension"));
  links.appendChild(mkLink("Academic integrity", "/academic-integrity"));
  root.appendChild(links);

  // ---- Advanced: server URL ----
  const details = el("details");
  details.appendChild(el("summary", undefined, "Server & settings"));
  const adv = el("div", "advanced-body");
  adv.appendChild(el("label", "label", "Adaptive Scholar server URL"));
  const apiInput = el("input", "input");
  apiInput.value = draftApiBase || current.apiBase;
  apiInput.placeholder = "https://adaptivescholar.app";
  apiInput.addEventListener("input", () => (draftApiBase = apiInput.value));
  adv.appendChild(apiInput);
  const saveApi = el("button", "btn btn-sm", "Save server URL");
  saveApi.type = "button";
  saveApi.addEventListener("click", async () => {
    const raw = (draftApiBase || current.apiBase).trim();
    let origin = "";
    try {
      const candidate = /^https?:\/\//i.test(raw)
        ? raw
        : /^(localhost|127\.0\.0\.1)/i.test(raw)
          ? `http://${raw}`
          : `https://${raw}`;
      origin = new URL(candidate).origin;
    } catch {
      /* background reports invalid URL */
    }
    if (origin) {
      try {
        await chrome.permissions.request({ origins: [`${origin}/*`] });
      } catch {
        /* optional permission declined; fetch will report clearly */
      }
    }
    const res = await send<StoredState>({ type: "AS_SET_API_BASE", apiBase: raw });
    if (res.ok && res.data) {
      state = res.data;
      feedback = { text: "Server URL saved.", kind: "ok" };
    } else {
      feedback = { text: res.error || "Invalid server URL.", kind: "error" };
    }
    render();
  });
  adv.appendChild(saveApi);
  details.appendChild(adv);
  root.appendChild(details);

  root.appendChild(el("div", "footer", "Visible, user-initiated study aid · © Adaptation Living LLC"));
  app.appendChild(root);
}

async function init(): Promise<void> {
  const stateResp = await send<StoredState>({ type: "AS_GET_STATE" });
  state = stateResp.data ?? null;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.url && /^https?:/i.test(tab.url)) {
    const adapter = detectSite(tab.url);
    tabSite = { id: adapter.id, displayName: adapter.displayName, supported: adapter.id !== "generic" };
  }
  render();
  if (state?.token) {
    const res = await send<StoredState>({ type: "AS_GET_STATE" });
    if (res.data) {
      state = res.data;
      render();
    }
  }
}

void init();
