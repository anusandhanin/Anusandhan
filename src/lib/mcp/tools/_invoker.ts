import type { ToolContext } from "@lovable.dev/mcp-js";
import mcp from "../index";

let registry: Map<string, any> | null = null;
function reg() {
  if (registry) return registry;
  registry = new Map();
  for (const t of (mcp as any).tools ?? []) registry.set(t.name, t);
  return registry;
}

/** Invoke another MCP tool in-process under the same OAuth/RLS context. */
export async function invokeTool(name: string, input: Record<string, unknown>, ctx: ToolContext): Promise<any> {
  const t = reg().get(name);
  if (!t) return { error: { code: "TOOL_NOT_FOUND", message: `Unknown tool: ${name}` }, isError: true };
  try {
    const res = await t.handler(input, ctx);
    return res.structuredContent ?? {};
  } catch (e: any) {
    return { error: { code: "TOOL_THREW", message: String(e?.message ?? e) }, isError: true };
  }
}

export function listRegisteredTools(): { name: string; title?: string; description?: string; inputSchema?: unknown; annotations?: unknown }[] {
  const out: any[] = [];
  for (const t of reg().values()) {
    out.push({
      name: t.name,
      title: t.title,
      description: t.description,
      inputSchema: t.inputSchema ?? null,
      annotations: t.annotations ?? null,
    });
  }
  return out;
}

export function getRegisteredTool(name: string) {
  return reg().get(name);
}
