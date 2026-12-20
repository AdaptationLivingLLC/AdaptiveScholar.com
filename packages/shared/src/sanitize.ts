/** Remove control characters (keeping newlines/tabs) and trim. */
export function cleanText(value: string): string {
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
}

export function truncate(value: string, max: number): string {
  if (value.length <= max) return value;
  return value.slice(0, Math.max(0, max - 1)).trimEnd() + "…";
}

/** Store only the origin + path of a page URL (never query strings or fragments). */
export function stripUrlSecrets(value: string | undefined | null): string | undefined {
  if (!value) return undefined;
  try {
    const u = new URL(value);
    if (u.protocol !== "http:" && u.protocol !== "https:") return undefined;
    return `${u.origin}${u.pathname}`.slice(0, 500);
  } catch {
    return undefined;
  }
}

/** Sensitive input field detection used by the extension capture sanitizer. */
export function isSensitiveField(field: { name?: string; type?: string; autocomplete?: string; id?: string }): boolean {
  const haystack = `${field.name ?? ""} ${field.id ?? ""} ${field.autocomplete ?? ""}`.toLowerCase();
  if (/(password|passwd|secret|token|csrf|api[-_]?key|credit[-_]?card|card[-_]?number|cvv|cvc|ssn|social[-_]?security)/.test(haystack)) {
    return true;
  }
  const type = (field.type ?? "").toLowerCase();
  return type === "password" || type === "hidden";
}
