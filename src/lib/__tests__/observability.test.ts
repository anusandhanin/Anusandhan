/// <reference types="bun" />
import { describe, it, expect, beforeEach } from "bun:test";
import { createLogger } from "@/integrations/logging/logger";
import { maskString, serializeForLog } from "@/integrations/logging/serializer";
import { normalizeError, toUserMessage } from "@/integrations/logging/errors";
import { createRequestContext, withRequestContext } from "@/integrations/logging/request";
import {
  __resetMetricsForTesting,
  estimateCost,
  getMetricsSnapshot,
  recordAI,
  runAllHealthChecks,
  startTrace,
} from "@/integrations/monitoring";

declare module "bun:test";

describe("observability P21.2", () => {
  beforeEach(() => __resetMetricsForTesting());

  it("masks sensitive keys during serialization", () => {
    const out = serializeForLog({ api_key: "sk-abcdefghij", nested: { authorization: "Bearer xyz123" } }) as {
      api_key: string;
      nested: { authorization: string };
    };
    expect(out.api_key).toBe(maskString("sk-abcdefghij"));
    expect(out.nested.authorization).toBe(maskString("Bearer xyz123"));
  });

  it("logger enriches entries with the active request context", async () => {
    const lines: string[] = [];
    const orig = console.log;
    console.log = (line: string) => lines.push(line);
    try {
      const ctx = createRequestContext({ route: "/x", method: "GET", userId: "u1" });
      await withRequestContext(ctx, async () => {
        createLogger({ level: "debug" }).info("hello", { extra: "world" });
      });
    } finally {
      console.log = orig;
    }
    const parsed = JSON.parse(lines[0]) as Record<string, unknown>;
    expect(parsed.route).toBe("/x");
    expect(parsed.userId).toBe("u1");
    expect(parsed.requestId).toBeDefined();
  });

  it("normalizes errors and returns safe user messages", () => {
    const n = normalizeError(Object.assign(new Error("boom"), { status: 429 }));
    expect(n.category).toBe("rate_limit");
    expect(toUserMessage(new Error("timeout hit"))).toMatch(/took too long/i);
  });

  it("aggregates AI telemetry into a metrics snapshot", () => {
    recordAI({
      operation: "text",
      provider: "lovable-gemini",
      model: "google/gemini-3-flash-preview",
      attempts: 1,
      failoverCount: 0,
      latencyMs: 120,
      inputTokens: 500,
      outputTokens: 200,
      estimatedCostUsd: estimateCost(500, 200, 0.1, 0.3),
      cacheHit: false,
      rateLimited: false,
      userId: "u1",
      feature: "study",
    });
    const snap = getMetricsSnapshot();
    expect(snap.totals.requests).toBe(1);
    expect(snap.providers[0].provider).toBe("lovable-gemini");
    expect(snap.costs.perFeature.find((c) => c.key === "study")?.requests).toBe(1);
  });

  it("startTrace records stage timings", async () => {
    const trace = startTrace("t");
    await trace.stage("s1", () => new Promise((r) => setTimeout(r, 5)));
    const { totalMs, stages } = trace.end();
    expect(stages).toHaveLength(1);
    expect(totalMs).toBeGreaterThanOrEqual(0);
  });

  it("aggregate health check returns a status", async () => {
    const h = await runAllHealthChecks();
    expect(["healthy", "degraded", "unavailable"]).toContain(h.status);
    expect(h.checks.length).toBeGreaterThan(0);
  });
});
