const buckets = new Map<string, number[]>();

/** Simple in-memory sliding-window limiter (per server instance). 0 disables it. */
export function checkRateLimit(key: string, limitPerMinute: number): { allowed: boolean; retryAfterSeconds: number } {
  if (!limitPerMinute || limitPerMinute <= 0) return { allowed: true, retryAfterSeconds: 0 };
  const now = Date.now();
  const windowStart = now - 60_000;
  const recent = (buckets.get(key) ?? []).filter((t) => t > windowStart);
  if (recent.length >= limitPerMinute) {
    buckets.set(key, recent);
    const retryAfterSeconds = Math.max(1, Math.ceil(((recent[0] ?? now) + 60_000 - now) / 1000));
    return { allowed: false, retryAfterSeconds };
  }
  recent.push(now);
  buckets.set(key, recent);
  if (buckets.size > 5000) {
    for (const k of buckets.keys()) {
      buckets.delete(k);
      if (buckets.size < 4000) break;
    }
  }
  return { allowed: true, retryAfterSeconds: 0 };
}
