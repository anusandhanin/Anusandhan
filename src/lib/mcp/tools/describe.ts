import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, ok, PLATFORM_VERSION, SCHEMA_VERSION, startTimer } from "./_shared";
import { getRegisteredTool, listRegisteredTools } from "./_invoker";

export const describeToolTool = defineTool({
  name: "describe_tool",
  title: "Describe an MCP tool",
  description: "Return the full description, parameters, response shape hints, permissions, version, and example for a specific MCP tool.",
  inputSchema: { name: z.string().min(1) },
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async ({ name }) => {
    const stop = startTimer();
    const t = getRegisteredTool(name);
    if (!t) return fail("TOOL_NOT_FOUND", `Unknown tool: ${name}`, { retryable: false });
    return ok({
      name: t.name,
      title: t.title,
      description: t.description,
      inputSchema: t.inputSchema ?? null,
      annotations: t.annotations ?? null,
      version: "1.0.0",
      requiresAuth: true,
      example: { input: {}, note: "See inputSchema for required params." },
    }, undefined, { tool: "describe_tool", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const describePlatformTool = defineTool({
  name: "describe_platform",
  title: "Describe the Anusandhan platform",
  description: "Return a machine-readable description of Anusandhan: name, version, subsystems, entry points, and MCP surface.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async () => {
    const stop = startTimer();
    return ok({
      platform: "anusandhan",
      version: PLATFORM_VERSION,
      schemaVersion: SCHEMA_VERSION,
      description: "AI-native Learning Operating System. Single source of truth for a student's learning data, analytics, and educational workflows.",
      subsystems: [
        "Raman AI ecosystem","Classroom","Exam Hub","Mock Studio","Daily Mission Engine",
        "Knowledge Graph","Learning Memory","Adaptive Learning Engine","Analytics",
        "Revision Planner","Study Planner","Flashcards","Quiz Engine","Notifications","Async Agent Jobs",
      ],
      mcp: {
        oauth: true,
        rls: true,
        tool_count: listRegisteredTools().length,
        entry_points: ["/mcp","/.well-known/oauth-protected-resource"],
      },
    }, undefined, { tool: "describe_platform", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const describeSchemaTool = defineTool({
  name: "describe_schema",
  title: "Describe MCP response schema conventions",
  description: "Describe the canonical MCP response envelope conventions (metadata block, unified error model, versioning).",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async () => {
    const stop = startTimer();
    return ok({
      schemaVersion: SCHEMA_VERSION,
      response_envelope: {
        success: { "<...tool fields>": "...", metadata: { tool: "string", toolVersion: "semver", schemaVersion: "date", platformVersion: "semver", pipeline: "string?", generatedBy: "anusandhan-mcp", timestamp: "iso", executionTimeMs: "number", source: "string", requestId: "string", cacheHit: "boolean?" } },
        error: { error: { code: "string", message: "string", retryable: "boolean", suggestedAction: "string?", requestId: "string", details: "object?" } },
      },
      versioning: "Semantic versioning per tool. Additive changes only; breaking changes ship as new tool names (`<tool>_v2`).",
    }, undefined, { tool: "describe_schema", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const describeCapabilitiesTool = defineTool({
  name: "describe_capabilities",
  title: "Describe MCP capabilities",
  description: "Return a compact catalog of every registered MCP tool for AI clients that want to plan multi-step workflows.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async () => {
    const stop = startTimer();
    return ok({
      tools: listRegisteredTools().map((t) => ({
        name: t.name, title: t.title, description: t.description,
        readOnly: (t.annotations as any)?.readOnlyHint ?? false,
      })),
    }, undefined, { tool: "describe_capabilities", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});
