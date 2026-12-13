/**
 * Thin, injectable LLM layer. One provider (Gemini), structured JSON output,
 * timeouts, bounded retries with backoff, model fallback, and Zod validation
 * with a single "repair" retry when the model returns malformed output.
 */
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { GROQ_MAX_RATE_WAIT_MS, GROQ_MAX_REQUEST_TOKENS, GROQ_RETRY_DELAYS_MS, GROQ_TIMEOUT_MS, LLM_RETRY_DELAYS_MS, LLM_TIMEOUT_MS } from "./config";

export type GenerateRequest<T> = {
  agent: "mastermind" | "workhorse" | "critic" | "scout";
  system: string;
  user: string;
  schema: z.ZodType<T>;
  temperature?: number;
};

/** Raw provider: returns model text for a JSON-schema constrained request. */
export interface LLM {
  readonly model: string;
  complete(req: { agent: string; system: string; user: string; jsonSchema: unknown; temperature: number }): Promise<string>;
}

export class LLMError extends Error {
  constructor(
    message: string,
    public retryable: boolean,
  ) {
    super(message);
  }
}

/** Parse + validate model text. Exported for tests. */
export function parseStructured<T>(text: string, schema: z.ZodType<T>): { ok: true; data: T } | { ok: false; error: string } {
  let raw: unknown;
  try {
    const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
    raw = JSON.parse(cleaned);
  } catch {
    return { ok: false, error: "Response was not valid JSON." };
  }
  const r = schema.safeParse(raw);
  if (!r.success) {
    const msg = r.error.issues
      .slice(0, 8)
      .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("; ");
    return { ok: false, error: msg };
  }
  return { ok: true, data: r.data };
}

const DROP_KEYS = new Set([
  "$schema", "additionalProperties", "pattern", "maxLength", "minLength", "maxItems", "minItems",
  "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "format", "default",
]);

/** Gemini's responseJsonSchema accepts a JSON-Schema subset; drop keywords it rejects. */
export function toGeminiSchema(schema: z.ZodType): unknown {
  const js = z.toJSONSchema(schema, { target: "draft-2020-12", io: "output" }) as Record<string, unknown>;
  const strip = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(strip);
    if (node && typeof node === "object") {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(node)) {
        // Bounds/patterns blow up Gemini's decoding state space; Zod enforces them after parsing.
        if (DROP_KEYS.has(k)) continue;
        out[k] = strip(v);
      }
      return out;
    }
    return node;
  };
  return strip(js);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function isRetryable(err: unknown): boolean {
  const s = String((err as { status?: number })?.status ?? "") + " " + String((err as Error)?.message ?? err);
  return /429|500|502|503|504|RESOURCE_EXHAUSTED|UNAVAILABLE|overloaded|timeout|aborted|fetch failed|ECONNRESET|json_validate_failed/i.test(s);
}

export class GeminiLLM implements LLM {
  private ai: GoogleGenAI;
  readonly model: string;
  private fallback: string;
  private timeoutMs: number;

  constructor(opts?: { apiKey?: string; model?: string; fallback?: string; timeoutMs?: number }) {
    const apiKey = opts?.apiKey ?? process.env.GEMINI_API_KEY;
    if (!apiKey) throw new LLMError("Server is missing GEMINI_API_KEY.", false);
    this.ai = new GoogleGenAI({ apiKey });
    this.model = opts?.model ?? process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";
    this.fallback = opts?.fallback ?? process.env.GEMINI_FALLBACK_MODEL ?? "gemini-3.1-flash-lite";
    this.timeoutMs = opts?.timeoutMs ?? LLM_TIMEOUT_MS;
  }

  private async callOnce(model: string, system: string, user: string, jsonSchema: unknown, temperature: number): Promise<string> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), this.timeoutMs);
    try {
      const res = await this.ai.models.generateContent({
        model,
        contents: [{ role: "user", parts: [{ text: user }] }],
        config: {
          systemInstruction: system,
          responseMimeType: "application/json",
          responseJsonSchema: jsonSchema,
          temperature,
          abortSignal: ctrl.signal,
        },
      });
      const text = res.text;
      if (!text) throw new LLMError("Model returned an empty response.", true);
      return text;
    } finally {
      clearTimeout(timer);
    }
  }

  /** Call with retry/backoff on transient errors, then fall back to a second model. */
  private async callResilient(system: string, user: string, jsonSchema: unknown, temperature: number): Promise<string> {
    const plan: [string, number][] = [
      ...LLM_RETRY_DELAYS_MS.primary.map((d): [string, number] => [this.model, d]),
      ...LLM_RETRY_DELAYS_MS.fallback.map((d): [string, number] => [this.fallback, d]),
    ];
    let last: unknown;
    for (const [model, wait] of plan) {
      if (wait) await sleep(wait);
      try {
        return await this.callOnce(model, system, user, jsonSchema, temperature);
      } catch (err) {
        last = err;
        if (!isRetryable(err)) break;
      }
    }
    const msg = String((last as Error)?.message ?? last);
    console.error("[llm] call failed:", msg.slice(0, 600));
    if (/API key|PERMISSION_DENIED|401|403/i.test(msg)) throw new LLMError("AI provider rejected the server's API key.", false);
    if (/429|RESOURCE_EXHAUSTED/i.test(msg)) throw new LLMError("AI provider rate limit reached. Please retry in a minute.", true);
    throw new LLMError("AI provider is unavailable right now. Please retry.", true);
  }

  complete(req: { system: string; user: string; jsonSchema: unknown; temperature: number }): Promise<string> {
    return this.callResilient(req.system, req.user, req.jsonSchema, req.temperature);
  }
}

/**
 * OpenAI-compatible chat endpoint (Groq by default) serving open-weight models. Used for the live-lookup
 * scout and as the backup when Gemini is rate-limited. JSON mode; the schema goes in the system prompt and
 * Zod still validates every response.
 */
export class OpenAICompatLLM implements LLM {
  readonly model: string;
  private apiKey: string;
  private baseUrl: string;
  private timeoutMs: number;
  private fetchImpl: typeof fetch;
  readonly maxRequestTokens: number;

  constructor(opts: { apiKey: string; model: string; baseUrl?: string; timeoutMs?: number; fetchImpl?: typeof fetch; maxRequestTokens?: number }) {
    if (!opts.apiKey) throw new LLMError("Missing API key for the backup model.", false);
    this.apiKey = opts.apiKey;
    this.model = opts.model;
    this.baseUrl = (opts.baseUrl ?? "https://api.groq.com/openai/v1").replace(/\/$/, "");
    this.timeoutMs = opts.timeoutMs ?? GROQ_TIMEOUT_MS;
    this.fetchImpl = opts.fetchImpl ?? fetch;
    this.maxRequestTokens = opts.maxRequestTokens ?? (Number(process.env.GROQ_MAX_REQUEST_TOKENS) || GROQ_MAX_REQUEST_TOKENS);
  }

  /** Groq from env, or null when GROQ_API_KEY is not set (the feature then stays off). */
  static fromEnv(modelVar: "GROQ_MODEL" | "GROQ_SCOUT_MODEL" = "GROQ_MODEL"): OpenAICompatLLM | null {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) return null;
    // Open-weight defaults on Groq: a larger model for backup planning, a faster one for the scout.
    const model = process.env[modelVar] || (modelVar === "GROQ_SCOUT_MODEL" ? "openai/gpt-oss-20b" : process.env.GROQ_MODEL || "openai/gpt-oss-120b");
    return new OpenAICompatLLM({ apiKey, model, baseUrl: process.env.GROQ_BASE_URL });
  }

  private async callOnce(system: string, user: string, temperature: number): Promise<string> {
    const res = await this.fetchImpl(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ model: this.model, temperature, response_format: { type: "json_object" }, ...(this.model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {}), messages: [{ role: "system", content: system }, { role: "user", content: user }] }),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!res.ok) {
      const detail = (await res.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 300);
      // Groq says how long to wait on a per-minute limit ("retry-after" header or "try again in 24.1s")
      const secs = Number(res.headers.get("retry-after")) || Number(detail.match(/try again in ([\d.]+)s/)?.[1]) || 0;
      throw Object.assign(new Error(`HTTP ${res.status} ${detail}`), { status: res.status, retryAfterMs: Math.ceil(secs * 1000) });
    }
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const text = data.choices?.[0]?.message?.content;
    if (!text) throw new LLMError(`${this.model} returned an empty response.`, true);
    return text;
  }

  async complete(req: { system: string; user: string; jsonSchema: unknown; temperature: number }): Promise<string> {
    const system = `${req.system}\n\n# RESPONSE FORMAT\nReply with ONE JSON object only (no prose, no code fences) that validates against this JSON Schema:\n${JSON.stringify(req.jsonSchema)}`;
    // ~4 characters per token; decline up front instead of burning the per-minute quota on a request that cannot fit.
    const estimate = Math.round((system.length + req.user.length) / 4);
    if (estimate > this.maxRequestTokens) throw new LLMError(`request is about ${estimate.toLocaleString("en-IN")} tokens, over this model's ${this.maxRequestTokens.toLocaleString("en-IN")}-token limit`, false);
    let last: unknown;
    for (const base of GROQ_RETRY_DELAYS_MS) {
      const asked = (last as { retryAfterMs?: number } | undefined)?.retryAfterMs ?? 0;
      const wait = base && asked > base && asked <= GROQ_MAX_RATE_WAIT_MS ? asked + 500 : base;
      if (wait) await sleep(wait);
      try {
        return await this.callOnce(system, req.user, req.temperature);
      } catch (err) {
        last = err;
        if (!isRetryable(err)) break;
      }
    }
    const msg = String((last as Error)?.message ?? last);
    console.error("[llm:openai-compat] call failed:", msg.slice(0, 300));
    if (/401|403/.test(msg)) throw new LLMError(`${this.model} rejected the server's API key.`, false);
    throw new LLMError(/429/.test(msg) ? `${this.model} rate limit reached` : `${this.model} is unavailable right now`, true);
  }
}

/** Structured generation with Zod validation and ONE repair attempt on malformed output. */
export async function generateStructured<T>(llm: LLM, req: GenerateRequest<T>, onRepair?: (err: string) => void): Promise<T> {
  const jsonSchema = toGeminiSchema(req.schema);
  const temperature = req.temperature ?? 0.4;
  const text = await llm.complete({ agent: req.agent, system: req.system, user: req.user, jsonSchema, temperature });
  const first = parseStructured(text, req.schema);
  if (first.ok) return first.data;
  onRepair?.(first.error);
  const repairUser = `${req.user}\n\n<previous_invalid_output>\n${text.slice(0, 12000)}\n</previous_invalid_output>\n<validation_errors>\n${first.error}\n</validation_errors>\nReturn the corrected JSON only, matching the schema exactly.`;
  const text2 = await llm.complete({ agent: req.agent, system: req.system, user: repairUser, jsonSchema, temperature: 0.2 });
  const second = parseStructured(text2, req.schema);
  if (second.ok) return second.data;
  throw new LLMError(`The ${req.agent} agent returned malformed output twice (${second.error}).`, true);
}
