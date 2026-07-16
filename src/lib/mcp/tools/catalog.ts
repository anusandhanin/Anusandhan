import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, ok, startTimer } from "./_shared";
import { listRegisteredTools } from "./_invoker";
import { TOOL_METADATA, WORKFLOW_DOCS } from "./_metadata";

export const toolCatalogTool = defineTool({
  name: "tool_catalog",
  title: "Categorised MCP tool catalog",
  description: "Return all registered MCP tools grouped by category with stability, version, latency hints, read/write flag, and related tools. Optional filter by category.",
  inputSchema: {
    category: z.string().optional(),
    includeSchemas: z.boolean().default(false),
  },
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async ({ category, includeSchemas }) => {
    const stop = startTimer();
    const tools = listRegisteredTools();
    const grouped: Record<string, any[]> = {};
    for (const t of tools) {
      const meta = TOOL_METADATA[t.name];
      const cat = meta?.category ?? "Uncategorized";
      if (category && cat.toLowerCase() !== category.toLowerCase()) continue;
      (grouped[cat] ??= []).push({
        name: t.name,
        title: t.title,
        description: t.description,
        category: cat,
        stability: meta?.stability ?? "stable",
        version: meta?.version ?? "1.0.0",
        introducedIn: meta?.introducedIn ?? "1.0.0",
        deprecatedIn: meta?.deprecatedIn,
        latencyMs: meta?.latencyMs,
        streaming: meta?.streaming ?? false,
        writes: meta?.writes ?? false,
        relatedTools: meta?.relatedTools ?? [],
        readOnly: (t.annotations as any)?.readOnlyHint ?? false,
        inputSchema: includeSchemas ? t.inputSchema ?? null : undefined,
      });
    }
    return ok(
      { categories: Object.keys(grouped).sort(), tools: grouped, totalTools: tools.length },
      undefined,
      { tool: "tool_catalog", toolVersion: "1.0.0", executionTimeMs: stop() },
    );
  },
});

export const workflowDocsTool = defineTool({
  name: "workflow_docs",
  title: "Workflow documentation",
  description: "Documentation for every orchestrated Anusandhan workflow: description, execution graph (tools invoked), expected duration, and outputs.",
  inputSchema: { workflow: z.string().optional() },
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async ({ workflow }) => {
    const stop = startTimer();
    if (workflow) {
      const w = WORKFLOW_DOCS[workflow];
      if (!w) return fail("WORKFLOW_NOT_FOUND", `Unknown workflow: ${workflow}`, { retryable: false });
      return ok({ workflow, ...w }, undefined, { tool: "workflow_docs", toolVersion: "1.0.0", executionTimeMs: stop() });
    }
    return ok(
      { workflows: WORKFLOW_DOCS, count: Object.keys(WORKFLOW_DOCS).length },
      undefined,
      { tool: "workflow_docs", toolVersion: "1.0.0", executionTimeMs: stop() },
    );
  },
});
