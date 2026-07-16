import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import mcp from "../index";
import { fail, ok, requireAuth, startTimer } from "./_shared";

/**
 * Execute several MCP tool calls in one request. Each operation runs under the
 * caller's OAuth session (RLS is preserved) via the same in-process registry.
 * Failures are isolated per-operation and returned in the same order.
 */
export default defineTool({
  name: "batch",
  title: "Batched MCP operations",
  description: "Execute several MCP tool calls in one request. Preserves OAuth + RLS. Results are returned in input order; a failing op does not abort the batch.",
  inputSchema: {
    operations: z.array(z.object({
      tool: z.string(),
      input: z.record(z.string(), z.any()).default({}),
    })).min(1).max(10),
  },
  annotations: { readOnlyHint: false, idempotentHint: false },
  handler: async ({ operations }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const registry = new Map<string, any>();
    for (const t of (mcp as any).tools ?? []) registry.set(t.name, t);

    const results = await Promise.all(operations.map(async (op) => {
      const tool = registry.get(op.tool);
      if (!tool) return { tool: op.tool, ok: false, error: { code: "TOOL_NOT_FOUND", message: `Unknown tool: ${op.tool}` } };
      if (op.tool === "batch") return { tool: op.tool, ok: false, error: { code: "NO_NESTED_BATCH", message: "Cannot nest batch." } };
      try {
        const res = await tool.handler(op.input, ctx);
        return { tool: op.tool, ok: !res.isError, result: res.structuredContent };
      } catch (e: any) {
        return { tool: op.tool, ok: false, error: { code: "TOOL_THREW", message: String(e?.message ?? e) } };
      }
    }));

    return ok({ count: results.length, results }, undefined, { tool: "batch", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});
