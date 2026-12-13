import { describe, expect, it } from "vitest";
import { isSpecificName, nameAppearsIn, normalizeNumbers, priceAppearsIn } from "@/lib/live/verify";
import { type ScoutOutput, liveLookup, verifyListings } from "@/lib/live";
import { type SearchResult, tavilySearch } from "@/lib/live/search";
import { LLMError, OpenAICompatLLM } from "@/lib/llm";
import { runOrchestration } from "@/lib/orchestrator";
import type { LLM } from "@/lib/llm";
import type { OrchestrationEvent } from "@/lib/schemas";
import { TODAY, festInput, goodPlan, taskPlan } from "./fixtures";

const page = (title: string, text: string, url = "https://example.com/" + encodeURIComponent(title)): SearchResult => ({ title, url, content: text, pageText: `${title}\n${text}` });

describe("price and name verification", () => {
  it("reads Indian and western digit grouping", () => {
    expect(normalizeNumbers("₹1,50,000 and Rs 1,500")).toBe("₹150000 and Rs 1500");
    expect(priceAppearsIn(150000, "Packages from ₹1,50,000 onwards")).toBe(true);
    expect(priceAppearsIn(450, "Veg: Rs. 450 per plate")).toBe(true);
  });
  it("rejects a number that is only part of a longer number", () => {
    expect(priceAppearsIn(1500, "Starting at ₹15,000")).toBe(false);
    expect(priceAppearsIn(500, "₹2,500 per plate")).toBe(false);
    expect(priceAppearsIn(500, "4.500 rating")).toBe(false);
  });
  it("rejects non-integers and zero", () => {
    expect(priceAppearsIn(0, "0")).toBe(false);
    expect(priceAppearsIn(12.5, "12.5")).toBe(false);
  });
  it("matches vendor names by their distinctive words", () => {
    expect(nameAppearsIn("Shree Ram Marriage Palace", "Book shree-ram marriage palace, Raipur")).toBe(true);
    expect(nameAppearsIn("Gupta Caterers", "Sharma Caterers in Indore")).toBe(false);
    expect(nameAppearsIn("Raipur", "Venues in RAIPUR")).toBe(true);
  });
});

const results = [
  page("Annapurna Caterers, Indore", "Annapurna Caterers. Veg ₹350 per plate, non-veg ₹450. Capacity 800 guests. Indore."),
  page("Top 10 caterers in Indore", "Lotus Caterers from ₹600 per plate. Indore."),
  page("Royal Lawn Bhopal", "Royal Lawn, Bhopal. ₹900 per plate."),
];

describe("verifyListings (code decides what a model may claim)", () => {
  const proposed: ScoutOutput["listings"] = [
    { resultIndex: 1, name: "Annapurna Caterers", category: "caterer", priceType: "per_plate", priceMin: 350, priceMax: 450, capacity: 1000, notes: "veg" },
    { resultIndex: 2, name: "Lotus Caterers", category: "caterer", priceType: "per_plate", priceMin: 550, notes: "" }, // wrong price
    { resultIndex: 3, name: "Royal Lawn", category: "venue", priceType: "per_plate", priceMin: 900, notes: "" }, // other city
    { resultIndex: 9, name: "Ghost Hall", category: "venue", priceType: "per_plate", priceMin: 100, notes: "" }, // no such result
  ];
  const { vendors, dropped } = verifyListings(proposed, results, "Indore", TODAY);

  it("keeps only listings whose name, price and city are on the cited page", () => {
    expect(vendors.map((v) => v.name)).toEqual(["Annapurna Caterers"]);
    expect(dropped).toHaveLength(3);
    expect(dropped.join(" ")).toMatch(/price 550 not on the page/);
    expect(dropped.join(" ")).toMatch(/does not mention the city/);
    expect(dropped.join(" ")).toMatch(/does not exist/);
  });
  it("takes the link from the search result and keeps only numbers seen on the page", () => {
    const v = vendors[0];
    expect(v.url).toBe(results[0].url);
    expect(v.live).toBe(true);
    expect(v.priceMax).toBe(450);
    expect(v.capacity).toBeUndefined(); // 1000 is not on the page (it says 800)
    expect(v.id).toMatch(/^v_live_indore_annapurna_caterers$/);
    expect(v.source).toBe("Live search: example.com");
  });
});

describe("stricter live checks (from the first real Indore run)", () => {
  const far = "Royal Orchid Caterers, Indore. Great food and service. " + "Lorem ipsum dolor sit amet. ".repeat(30) + "Other vendor: ₹450 per plate.";
  const listing = [
    page("Indore venues", "Banquet Hall, Indore. ₹350 per plate. Seats 50."),
    page("Royal Orchid", far),
    page("Sunrise Lawn Indore", "Sunrise Lawn, Indore. Veg ₹700 per plate. Capacity 120 guests."),
    page("Patel Caterers Indore", "Patel Caterers, Indore. Veg ₹300 per plate. Served 30000 guests so far."),
  ];
  const { vendors, dropped } = verifyListings(
    [
      { resultIndex: 1, name: "Banquet Hall", category: "venue", priceType: "per_plate", priceMin: 350, notes: "" },
      { resultIndex: 2, name: "Royal Orchid Caterers", category: "caterer", priceType: "per_plate", priceMin: 450, notes: "" },
      { resultIndex: 3, name: "Sunrise Lawn", category: "venue", priceType: "per_plate", priceMin: 700, capacity: 120, notes: "" },
      { resultIndex: 4, name: "Patel Caterers", category: "caterer", priceType: "per_plate", priceMin: 300, capacity: 30000, notes: "" },
    ],
    listing,
    "Indore",
    TODAY,
    250,
  );
  it("drops directory headings, prices that belong to someone else, and venues too small for the guests", () => {
    expect(dropped.join(" | ")).toMatch(/Banquet Hall: generic name/);
    expect(dropped.join(" | ")).toMatch(/Royal Orchid Caterers: price 450 not next to the name/);
    expect(dropped.join(" | ")).toMatch(/Sunrise Lawn: venue holds 120, fewer than 250 guests/);
  });
  it("rejects page headings seen in the live Lucknow run, keeps real names", () => {
    for (const h of ["Best 40 Banquet Halls in Butler Colony", "Affordable Venues in Sarojini Nagar", "Vegetarian Catering Services in Lucknow", "20 Best Wedding Venues in Lucknow", "Venues under ₹1500"])
      expect(isSpecificName(h, "Lucknow"), h).toBe(false);
    for (const n of ["Vinayak Banquet & Party Hall", "Goswami Caterer", "Shree Events and Caterers", "Patel Caters and Events"]) expect(isSpecificName(n, "Lucknow"), n).toBe(true);
  });
  it("ignores capacity for non-venues", () => {
    expect(vendors.map((v) => v.name)).toEqual(["Patel Caterers"]);
    expect(vendors[0].capacity).toBeUndefined();
  });
});

describe("liveLookup", () => {
  it("searches each category once, asks the scout once, and verifies", async () => {
    const queries: string[] = [];
    let scoutCalls = 0;
    const { vendors, summary } = await liveLookup(
      { city: "Indore", guests: 200, today: TODAY },
      {
        search: async (q) => (queries.push(q), q.includes("caterers") ? [results[0], results[1]] : []),
        extract: async () => (scoutCalls++, { listings: [{ resultIndex: 1, name: "Annapurna Caterers", category: "caterer", priceType: "per_plate", priceMin: 350, notes: "" }] }),
      },
    );
    expect(queries).toHaveLength(4);
    expect(scoutCalls).toBe(1);
    expect(vendors).toHaveLength(1);
    expect(summary).toMatchObject({ queries: 4, results: 2, proposed: 1, verified: 1 });
  });
  it("never throws: search outages come back as an error summary", async () => {
    const { vendors, summary } = await liveLookup(
      { city: "Indore", guests: 50, today: TODAY },
      { search: async () => Promise.reject(new Error("Search failed: HTTP 432")), extract: async () => ({ listings: [] }) },
    );
    expect(vendors).toEqual([]);
    expect(summary.error).toMatch(/432/);
  });
});

function fakeFetch(responses: { status: number; body: unknown }[], seen: { url: string; init: RequestInit }[] = []): typeof fetch {
  return (async (url: string, init: RequestInit) => {
    seen.push({ url, init });
    const r = responses.shift() ?? { status: 500, body: {} };
    return new Response(JSON.stringify(r.body), { status: r.status, headers: { "content-type": "application/json" } });
  }) as unknown as typeof fetch;
}

describe("tavilySearch", () => {
  it("maps results, keeps page text for verification and drops non-https links", async () => {
    const seen: { url: string; init: RequestInit }[] = [];
    const search = tavilySearch("tvly-test", fakeFetch([{ status: 200, body: { results: [{ title: "A", url: "https://a.in/x", content: "₹500", raw_content: "full page ₹500" }, { title: "B", url: "http://b.in", content: "x" }] } }], seen));
    const r = await search("caterers in Indore");
    expect(r).toHaveLength(1);
    expect(r[0].pageText).toContain("full page");
    expect(String((seen[0].init.headers as Record<string, string>).authorization)).toBe("Bearer tvly-test");
  });
  it("throws on HTTP errors (liveLookup turns that into a summary)", async () => {
    await expect(tavilySearch("k", fakeFetch([{ status: 401, body: {} }]))("q")).rejects.toThrow(/401/);
  });
});

describe("OpenAICompatLLM (Groq backup / scout)", () => {
  const req = { system: "SYS", user: "USER", jsonSchema: { type: "object" }, temperature: 0.2 };
  it("sends JSON mode with the schema in the system prompt and returns the content", async () => {
    const seen: { url: string; init: RequestInit }[] = [];
    const llm = new OpenAICompatLLM({ apiKey: "gsk", model: "llama-test", fetchImpl: fakeFetch([{ status: 200, body: { choices: [{ message: { content: '{"ok":true}' } }] } }], seen) });
    expect(await llm.complete(req)).toBe('{"ok":true}');
    const body = JSON.parse(String(seen[0].init.body));
    expect(seen[0].url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(body.response_format).toEqual({ type: "json_object" });
    expect(body.messages[0].content).toMatch(/SYS[\s\S]*JSON Schema[\s\S]*"type":"object"/);
  });
  it("retries a rate limit once, then succeeds", async () => {
    const llm = new OpenAICompatLLM({ apiKey: "gsk", model: "m", fetchImpl: fakeFetch([{ status: 429, body: {} }, { status: 200, body: { choices: [{ message: { content: "{}" } }] } }]) });
    expect(await llm.complete(req)).toBe("{}");
  });
  it("a rejected key is a non-retryable error", async () => {
    const llm = new OpenAICompatLLM({ apiKey: "bad", model: "m", fetchImpl: fakeFetch([{ status: 401, body: {} }]) });
    await expect(llm.complete(req)).rejects.toMatchObject({ retryable: false });
  });
});

/* ------------------------------------------------------------------ */
/* Orchestrator integration                                            */
/* ------------------------------------------------------------------ */

const j = (v: unknown) => JSON.stringify(v);
const clean = j({ summary: "Fine.", issues: [], compromises: [] });

function scripted(map: Partial<Record<string, (string | Error)[]>>, model = "primary"): LLM & { calls: string[] } {
  const calls: string[] = [];
  return {
    model,
    calls,
    async complete({ agent }) {
      calls.push(agent);
      const next = map[agent]?.shift();
      if (next === undefined) throw new Error(`no script for ${agent}`);
      if (next instanceof Error) throw next;
      return next;
    },
  };
}

describe("orchestrator: Groq backup and live lookup", () => {
  it("switches a step to the backup model when Gemini is rate-limited, and says so", async () => {
    const primary = scripted({ mastermind: [j(taskPlan)], workhorse: [new LLMError("AI provider rate limit reached.", true)], critic: [clean] });
    const backup = scripted({ workhorse: [j(goodPlan())] }, "llama-backup");
    const events: OrchestrationEvent[] = [];
    const r = await runOrchestration(festInput, { llm: primary, backup, today: TODAY, emit: (e) => events.push(e) });
    expect(backup.calls).toEqual(["workhorse"]);
    expect(r.model).toMatch(/primary \+ backup llama-backup \(1 step\)/);
    expect(events.some((e) => e.type === "log" && /backup model llama-backup/.test(e.message))).toBe(true);
    expect(r.llmCalls).toBe(4);
  });

  it("does not use the backup for non-retryable failures (e.g. a bad key)", async () => {
    const primary = scripted({ mastermind: [new LLMError("AI provider rejected the server's API key.", false)] });
    const backup = scripted({}, "llama-backup");
    await expect(runOrchestration(festInput, { llm: primary, backup, today: TODAY, emit: () => {} })).rejects.toThrow(/API key/);
    expect(backup.calls).toEqual([]);
  });

  it("looks up live vendors for a city outside the catalog; planners can cite them and code checks them", async () => {
    const input = { ...festInput, location: "Indore" };
    const plan = goodPlan();
    plan.budget.lines[0] = { ...plan.budget.lines[0], sourceId: "v_live_indore_annapurna_caterers", quantity: 1 };
    const primary = scripted({ mastermind: [j(taskPlan)], workhorse: [j(plan)], critic: [clean] });
    const scout = scripted({ scout: [j({ listings: [{ resultIndex: 1, name: "Annapurna Caterers", category: "caterer", priceType: "per_plate", priceMin: 350, notes: "veg" }] })] }, "llama-scout");
    const events: OrchestrationEvent[] = [];
    const r = await runOrchestration(input, { llm: primary, scout, search: async () => [results[0]], today: TODAY, emit: (e) => events.push(e) });

    expect(r.sourcing?.live).toMatchObject({ city: "Indore", verified: 1 });
    expect(r.sourcing?.vendors.some((v) => v.live && v.name === "Annapurna Caterers")).toBe(true);
    expect(events.some((e) => e.type === "log" && /code verified 1/.test(e.message))).toBe(true);
    expect(r.issues.some((i) => i.rule === "CATALOG_REF_UNKNOWN")).toBe(false);
    expect(r.sourcing?.vendors.find((v) => v.live)?.url).toBe(results[0].url);
    expect(r.llmCalls).toBe(4); // mastermind + scout + workhorse + critic
  });

  it("skips live lookup for catalog cities unless the user asks for it", async () => {
    const primary = scripted({ mastermind: [j(taskPlan)], workhorse: [j(goodPlan())], critic: [clean] });
    let searched = 0;
    const r = await runOrchestration({ ...festInput, location: "Pune" }, { llm: primary, scout: scripted({}), search: async () => (searched++, []), today: TODAY, emit: () => {} });
    expect(searched).toBe(0);
    expect(r.sourcing?.live).toBeUndefined();
  });
});
