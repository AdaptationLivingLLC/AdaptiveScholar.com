import type { SourceRef } from "@adaptive-scholar/shared";

/**
 * Real-world retrieval layer for the fact-checking step.
 * Providers, in order of preference:
 *  - Tavily  (TAVILY_API_KEY)     https://tavily.com
 *  - Brave   (BRAVE_SEARCH_API_KEY) https://brave.com/search/api/
 *  - DuckDuckGo HTML (no key, best effort)
 *  - none    (returns [])
 */

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#x2F;/g, "/")
    .replace(/&nbsp;/g, " ");
}

function stripTags(value: string): string {
  return decodeHtmlEntities(value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
}

async function tavilySearch(query: string, maxResults: number): Promise<SourceRef[]> {
  const response = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      api_key: process.env.TAVILY_API_KEY,
      query,
      max_results: maxResults,
      search_depth: "basic",
      include_answer: false,
      include_raw_content: false,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) return [];
  const data = (await response.json()) as { results?: Array<{ title?: string; url?: string; content?: string }> };
  return (data.results ?? [])
    .filter((r) => r.url)
    .slice(0, maxResults)
    .map((r) => ({
      title: stripTags(r.title ?? r.url!),
      url: r.url!,
      snippet: stripTags(r.content ?? "").slice(0, 700),
    }));
}

async function braveSearch(query: string, maxResults: number): Promise<SourceRef[]> {
  const url = new URL("https://api.search.brave.com/res/v1/web/search");
  url.searchParams.set("q", query);
  url.searchParams.set("count", String(maxResults));
  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      "X-Subscription-Token": process.env.BRAVE_SEARCH_API_KEY ?? "",
    },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) return [];
  const data = (await response.json()) as {
    web?: { results?: Array<{ title?: string; url?: string; description?: string }> };
  };
  return (data.web?.results ?? [])
    .filter((r) => r.url)
    .slice(0, maxResults)
    .map((r) => ({
      title: stripTags(r.title ?? r.url!),
      url: r.url!,
      snippet: stripTags(r.description ?? "").slice(0, 700),
    }));
}

async function duckDuckGoSearch(query: string, maxResults: number): Promise<SourceRef[]> {
  const response = await fetch("https://html.duckduckgo.com/html/", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36",
    },
    body: new URLSearchParams({ q: query }).toString(),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) return [];
  const html = await response.text();
  const results: SourceRef[] = [];
  const anchorRe = /<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;
  while ((match = anchorRe.exec(html)) && results.length < maxResults) {
    let href = decodeHtmlEntities(match[1] ?? "");
    try {
      if (href.startsWith("//")) href = `https:${href}`;
      const parsed = new URL(href);
      const uddg = parsed.searchParams.get("uddg");
      if (uddg) href = uddg;
    } catch {
      continue;
    }
    if (!/^https?:\/\//i.test(href)) continue;
    const title = stripTags(match[2] ?? "");
    if (!title) continue;
    // Grab the next snippet block, if present.
    const after = html.slice(anchorRe.lastIndex, anchorRe.lastIndex + 1500);
    const snippetMatch = after.match(/class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/(?:a|div|span)>/i);
    results.push({
      title: title.slice(0, 200),
      url: href,
      snippet: snippetMatch ? stripTags(snippetMatch[1] ?? "").slice(0, 700) : "",
    });
  }
  return results;
}

async function wikipediaSearch(query: string, maxResults: number): Promise<SourceRef[]> {
  const url = new URL("https://en.wikipedia.org/w/api.php");
  url.searchParams.set("action", "query");
  url.searchParams.set("list", "search");
  url.searchParams.set("srsearch", query);
  url.searchParams.set("srlimit", String(maxResults));
  url.searchParams.set("format", "json");
  url.searchParams.set("origin", "*");
  const response = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "AdaptiveScholar/1.0 (study assistant fact-checker)" },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) return [];
  const data = (await response.json()) as {
    query?: { search?: Array<{ title?: string; snippet?: string }> };
  };
  return (data.query?.search ?? [])
    .filter((r) => r.title)
    .slice(0, maxResults)
    .map((r) => ({
      title: r.title!,
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(r.title!.replace(/ /g, "_"))}`,
      snippet: stripTags(r.snippet ?? "").slice(0, 700),
    }));
}

export async function searchWeb(query: string, maxResults = 4, providerOverride?: string): Promise<SourceRef[]> {
  const cleaned = query.trim().slice(0, 300);
  if (!cleaned) return [];
  const provider = (providerOverride || process.env.SEARCH_PROVIDER || "auto").toLowerCase();

  try {
    if (provider === "none") return [];
    if (provider === "tavily" || (provider === "auto" && process.env.TAVILY_API_KEY)) {
      if (process.env.TAVILY_API_KEY) return await tavilySearch(cleaned, maxResults);
      if (provider === "tavily") return [];
    }
    if (provider === "brave" || (provider === "auto" && process.env.BRAVE_SEARCH_API_KEY)) {
      if (process.env.BRAVE_SEARCH_API_KEY) return await braveSearch(cleaned, maxResults);
      if (provider === "brave") return [];
    }
    if (provider === "wikipedia") return await wikipediaSearch(cleaned, maxResults);
    if (provider === "duckduckgo" || provider === "auto") {
      const ddg = await duckDuckGoSearch(cleaned, maxResults);
      if (ddg.length > 0 || provider === "duckduckgo") return ddg;
      // Keyless fallback: encyclopedic search via Wikipedia API.
      return await wikipediaSearch(cleaned, maxResults);
    }
  } catch {
    return [];
  }
  return [];
}

export async function searchMany(queries: string[], perQuery = 3, providerOverride?: string): Promise<SourceRef[]> {
  const unique = Array.from(new Set(queries.map((q) => q.trim()).filter(Boolean))).slice(0, 5);
  if (unique.length === 0 || (providerOverride || process.env.SEARCH_PROVIDER) === "none") return [];
  const batches = await Promise.all(unique.map((q) => searchWeb(q, perQuery, providerOverride)));
  const seen = new Set<string>();
  const out: SourceRef[] = [];
  for (const batch of batches) {
    for (const source of batch) {
      if (seen.has(source.url)) continue;
      seen.add(source.url);
      out.push(source);
      if (out.length >= 8) return out;
    }
  }
  return out;
}
