import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import type { OrchestrationEvent } from "@/lib/schemas";
import { addDays } from "@/lib/schemas";
import { todayIST } from "@/lib/today";
import { goodPlan, taskPlan } from "./fixtures";

/** Scripted model responses per agent, consumed in order. */
const script: Record<string, (string | Error)[]> = {};

vi.mock("@/lib/llm", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/llm")>();
  class MockLLM {
    readonly model = "mock-model";
    async complete({ agent }: { agent: string }) {
      const next = script[agent]?.shift();
      if (next === undefined) throw new Error(`no scripted response for ${agent}`);
      if (next instanceof Error) throw next;
      return next;
    }
  }
  return { ...actual, GeminiLLM: MockLLM };
});

const { POST } = await import("@/app/api/plan/route");
const { LLMError } = await import("@/lib/llm");

let ip = 0;
function request(body: unknown) {
  return new Request("http://localhost/api/plan", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": `172.16.0.${++ip}` },
    body: JSON.stringify(body),
  }) as unknown as NextRequest;
}

async function readStream(res: Response): Promise<OrchestrationEvent[]> {
  const text = await res.text();
  return text.split("\n").filter(Boolean).map((l) => JSON.parse(l) as OrchestrationEvent);
}

const input = { eventType: "College tech fest", eventDate: addDays(todayIST(), 45), budget: 200000, guests: 500, startTime: "09:00", endTime: "18:00" };

describe("POST /api/plan streaming (mocked model)", () => {
  beforeEach(() => {
    for (const k of Object.keys(script)) delete script[k];
    process.env.GEMINI_API_KEY = "test-key";
  });

  it("streams real orchestration events in order and ends with a computed verdict", async () => {
    script.mastermind = [JSON.stringify(taskPlan)];
    script.workhorse = [JSON.stringify(goodPlan())];
    script.critic = [JSON.stringify({ summary: "Looks workable.", issues: [], compromises: [] })];

    const res = await POST(request(input));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/x-ndjson");

    const events = await readStream(res);
    const stages = events.filter((e) => e.type === "stage").map((e) => (e as { stage: string }).stage);
    expect(stages).toEqual(["plan", "source", "execute", "check", "review", "final"]);
    expect(events.some((e) => e.type === "tasks")).toBe(true);
    const last = events.at(-1)!;
    expect(last.type).toBe("result");
    if (last.type === "result") {
      expect(last.result.status).toBe("validated");
      expect(last.result.llmCalls).toBe(3);
      expect(last.result.model).toBe("mock-model");
    }
  });

  it("ends the stream with a retryable error event (and no plan) when the model fails mid-run", async () => {
    script.mastermind = [JSON.stringify(taskPlan)];
    script.workhorse = [new LLMError("AI provider is unavailable right now. Please retry.", true)];

    const events = await readStream(await POST(request(input)));
    const last = events.at(-1)!;
    expect(last).toMatchObject({ type: "error", retryable: true });
    expect(events.some((e) => e.type === "result")).toBe(false);
  });
});
