import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { ok, PLATFORM_VERSION, SCHEMA_VERSION, requireAuth, runtimeStats, safe, startTimer, supabaseForUser } from "./_shared";
import { listRegisteredTools } from "./_invoker";
import { TOOL_METADATA } from "./_metadata";

export const healthCheckTool = defineTool({
  name: "health_check",
  title: "Platform health check",
  description: "Return a machine-readable health snapshot: server status, manifest version, OAuth, database, cache, uptime and build version. Safe to call unauthenticated for the server portion; per-user checks require auth.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async (_i, ctx) => {
    const stop = startTimer();
    const now = new Date().toISOString();
    let db: "ok" | "error" | "unauthenticated" = "unauthenticated";
    let dbLatencyMs: number | null = null;
    if (ctx.isAuthenticated()) {
      const t0 = Date.now();
      try {
        const sb = supabaseForUser(ctx);
        const { error } = await sb.from("learning_events").select("id", { count: "exact", head: true }).limit(1);
        db = error ? "error" : "ok";
        dbLatencyMs = Date.now() - t0;
      } catch { db = "error"; }
    }
    return ok({
      status: db === "error" ? "degraded" : "ok",
      server: "ok",
      timestamp: now,
      platformVersion: PLATFORM_VERSION,
      schemaVersion: SCHEMA_VERSION,
      manifest: { toolCount: listRegisteredTools().length },
      oauth: { enabled: true, authenticated: ctx.isAuthenticated() },
      database: { status: db, latencyMs: dbLatencyMs },
      cache: runtimeStats(),
      metadata_registered: Object.keys(TOOL_METADATA).length,
    }, undefined, { tool: "health_check", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const systemStatisticsTool = defineTool({
  name: "system_statistics",
  title: "Platform statistics",
  description: "Aggregate telemetry the caller can see (per-user, RLS-scoped): MCP call counts by tool, workflows executed, average latency, cache/breaker state. Includes global runtime stats where safe.",
  inputSchema: { windowDays: z.number().int().min(1).max(90).default(7) },
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async ({ windowDays }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const sb = supabaseForUser(ctx);
    const since = new Date(Date.now() - windowDays * 86400_000).toISOString();
    const res = await safe(
      sb.from("learning_events").select("event_type,payload,created_at").eq("event_type", "mcp_tool_invoked").gte("created_at", since).limit(1000),
      { data: [] as any[] },
    );
    const rows: any[] = res.data ?? [];
    const byTool: Record<string, number> = {};
    let workflows = 0;
    for (const r of rows) {
      const tool = r?.payload?.tool ?? "unknown";
      byTool[tool] = (byTool[tool] ?? 0) + 1;
      if (tool === "execute_learning_workflow") workflows++;
    }
    return ok({
      windowDays,
      totalCalls: rows.length,
      workflowsExecuted: workflows,
      callsByTool: byTool,
      runtime: runtimeStats(),
    }, undefined, { tool: "system_statistics", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});
