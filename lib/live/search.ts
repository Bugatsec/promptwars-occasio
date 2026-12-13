/**
 * Tavily web search (server-side only). Returns titles, URLs, snippets and page text so code can verify
 * every price the scout model reports.
 */
import { LIVE_LOOKUP } from "../config";

export type SearchResult = { title: string; url: string; content: string; pageText: string };
export type SearchFn = (query: string) => Promise<SearchResult[]>;

type TavilyResponse = { results?: { title?: string; url?: string; content?: string; raw_content?: string | null }[] };

export function tavilySearch(apiKey: string, fetchImpl: typeof fetch = fetch): SearchFn {
  return async (query) => {
    const res = await fetchImpl("https://api.tavily.com/search", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ query, search_depth: "advanced", chunks_per_source: 3, max_results: LIVE_LOOKUP.resultsPerQuery, include_raw_content: true, include_answer: false, country: "india" }),
      signal: AbortSignal.timeout(LIVE_LOOKUP.searchTimeoutMs),
    });
    if (!res.ok) throw new Error(`Search failed: HTTP ${res.status}`);
    const data = (await res.json()) as TavilyResponse;
    return (data.results ?? [])
      .filter((r) => typeof r.url === "string" && r.url.startsWith("https://"))
      .map((r) => ({
        title: String(r.title ?? "").slice(0, 200),
        url: r.url!,
        content: String(r.content ?? ""),
        pageText: `${r.title ?? ""}\n${r.content ?? ""}\n${r.raw_content ?? ""}`.slice(0, LIVE_LOOKUP.maxPageChars),
      }));
  };
}

/** Search from env, or null when TAVILY_API_KEY is not set (live lookup then stays off). */
export function searchFromEnv(): SearchFn | null {
  const key = process.env.TAVILY_API_KEY;
  return key ? tavilySearch(key) : null;
}
