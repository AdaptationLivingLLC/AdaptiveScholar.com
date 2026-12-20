"use client";

import { useEffect } from "react";

/** Posts the embedded page height to the parent frame (for GHL Custom Pages). */
export function EmbedAutoHeight() {
  useEffect(() => {
    if (typeof window === "undefined" || window.parent === window) return;
    const post = () => {
      const height = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
      window.parent.postMessage({ type: "adaptive-scholar:height", height }, "*");
    };
    post();
    const observer = new ResizeObserver(post);
    observer.observe(document.body);
    window.addEventListener("load", post);
    return () => {
      observer.disconnect();
      window.removeEventListener("load", post);
    };
  }, []);
  return null;
}
