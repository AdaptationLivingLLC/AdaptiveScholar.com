import type { SolveResult, StudyMode } from "@adaptive-scholar/shared/types";
import { detectSite } from "./adapters";
import { collectQuestionImages, extractQuestionContext, findQuestionContainer, sanitizePageUrl } from "./extract";
import { ScholarOverlay } from "./ui";

(() => {
  if (!/^https?:$/.test(location.protocol)) return;

  const overlay = new ScholarOverlay();
  let selectionAnchor: Element | null = null;

  function anchorFromSelection(): Element | null {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) return null;
    const node = selection.anchorNode;
    if (!node) return null;
    return node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement;
  }

  async function solveFromSelection(): Promise<void> {
    const anchor = selectionAnchor;
    if (!anchor || !anchor.isConnected) {
      overlay.showError("Select the question on the page first, then click “Explain with Adaptive Scholar”.");
      return;
    }
    overlay.hidePill();

    const adapter = detectSite(location.href);
    const stored = await chrome.storage.local.get(["disabledSites", "mode"]);
    const disabled = Array.isArray(stored.disabledSites) ? (stored.disabledSites as string[]) : [];
    if (disabled.includes(adapter.id)) {
      overlay.showError(`Adaptive Scholar is paused on ${adapter.displayName}. Turn it back on in the extension popup.`);
      return;
    }

    const container = findQuestionContainer(anchor, adapter);
    const context = extractQuestionContext(container, adapter.id, sanitizePageUrl(location.href));
    if (!context.questionText || context.questionText.trim().length < 2) {
      overlay.showError("Couldn't read the question from this area. Try selecting the question text itself, then click again.");
      return;
    }

    overlay.showLoading(context.questionText);
    try {
      const images = await collectQuestionImages(container);
      if (images.length > 0) context.images = images;
    } catch {
      /* image capture is best-effort */
    }

    const mode = ((stored.mode as StudyMode | undefined) ?? "study") as StudyMode;
    chrome.runtime.sendMessage(
      { type: "AS_SOLVE", payload: { context, mode } },
      (response: { ok?: boolean; error?: string; data?: SolveResult } | undefined) => {
        if (chrome.runtime.lastError) {
          overlay.showError(chrome.runtime.lastError.message || "The extension could not reach its background worker.");
          return;
        }
        if (!response?.ok || !response.data) {
          overlay.showError(response?.error || "Could not solve this question. Please try again.");
          return;
        }
        overlay.showResult(response.data, mode);
      },
    );
  }

  document.addEventListener(
    "mouseup",
    (event) => {
      if (overlay.isOwnElement(event.target)) return;
      const selection = window.getSelection();
      const text = selection?.toString().trim() ?? "";
      if (!selection || selection.isCollapsed || text.length < 2) {
        overlay.hidePill();
        return;
      }
      const anchor = anchorFromSelection();
      if (!anchor) return;
      selectionAnchor = anchor;
      try {
        const rect = selection.getRangeAt(0).getBoundingClientRect();
        overlay.showPill(rect.left + rect.width / 2, rect.bottom + 10, () => void solveFromSelection());
      } catch {
        /* ignore */
      }
    },
    true,
  );

  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape") overlay.hidePill();
    },
    true,
  );

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "AS_SOLVE_FROM_SELECTION") {
      if (!selectionAnchor || !selectionAnchor.isConnected) {
        selectionAnchor = anchorFromSelection();
      }
      if (!selectionAnchor) {
        overlay.showError("Select a question on the page first, then right-click and choose “Explain with Adaptive Scholar”.");
        sendResponse({ ok: false });
        return;
      }
      void solveFromSelection();
      sendResponse({ ok: true });
      return;
    }
    if (message?.type === "AS_PING") {
      const adapter = detectSite(location.href);
      sendResponse({ ok: true, site: adapter.id, supported: adapter.id !== "generic" });
      return;
    }
  });
})();
