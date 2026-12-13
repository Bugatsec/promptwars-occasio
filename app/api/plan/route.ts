import { NextRequest } from "next/server";
import { EventInputSchema, checkInputConsistency, type OrchestrationEvent } from "@/lib/schemas";
import { GeminiLLM, LLMError, OpenAICompatLLM } from "@/lib/llm";
import { searchFromEnv } from "@/lib/live/search";
import { runOrchestration } from "@/lib/orchestrator";
import { clientIp, rateLimit, release, tryAcquire } from "@/lib/ratelimit";
import { todayIST } from "@/lib/today";
import { MAX_BODY_BYTES, PLAN_TIME_BUDGET_MS } from "@/lib/config";

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

/**
 * POST /api/plan
 * Body: EventInput JSON. Response: application/x-ndjson stream of OrchestrationEvent,
 * ending with a {type:"result"} or {type:"error"} event.
 */
export async function POST(req: NextRequest) {
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_BODY_BYTES) return json(413, { error: "Request too large." });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: "Body must be JSON." });
  }
  const parsed = EventInputSchema.safeParse(body);
  if (!parsed.success) {
    return json(400, {
      error: "Invalid input.",
      fields: parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message })),
    });
  }
  const today = todayIST();
  const dateErrors = checkInputConsistency(parsed.data, today);
  if (dateErrors.length) return json(400, { error: dateErrors.join(" "), fields: dateErrors.map((m) => ({ field: "eventDate", message: m })) });

  const rl = rateLimit(clientIp(req.headers));
  if (!rl.ok) return json(429, { error: `Too many plans generated. Try again in ${Math.ceil(rl.retryAfterSec / 60)} min.` }, { "retry-after": String(rl.retryAfterSec) });
  if (!tryAcquire()) return json(503, { error: "The planners are busy with other events. Please retry in a moment." });

  let llm: GeminiLLM;
  try {
    llm = new GeminiLLM();
  } catch (e) {
    release();
    return json(500, { error: (e as Error).message });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (e: OrchestrationEvent) => {
        try {
          controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
        } catch {
          /* client went away */
        }
      };
      try {
        const result = await runOrchestration(parsed.data, { llm, today, emit: send, timeBudgetMs: PLAN_TIME_BUDGET_MS, backup: OpenAICompatLLM.fromEnv("GROQ_MODEL") ?? undefined, scout: OpenAICompatLLM.fromEnv("GROQ_SCOUT_MODEL") ?? undefined, search: searchFromEnv() ?? undefined });
        send({ type: "result", result, t: result.durationMs });
      } catch (err) {
        const retryable = err instanceof LLMError ? err.retryable : true;
        const message = err instanceof LLMError ? err.message : "Planning failed unexpectedly. Please retry.";
        if (!(err instanceof LLMError)) console.error("orchestration failed", err);
        send({ type: "error", message, retryable, t: 0 });
      } finally {
        release();
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" },
  });
}
