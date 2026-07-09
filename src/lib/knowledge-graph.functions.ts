import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { KnowledgeGraphRequestSchema } from "@/lib/schema/knowledge-graph";

/**
 * Public entrypoint to the Raman Knowledge Graph Engine.
 * All AI agents route reads/writes through this validated surface.
 */
export const runKnowledgeGraph = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => KnowledgeGraphRequestSchema.parse(input))
  .handler(async ({ data }) => {
    const { applyKnowledgeGraphRequest } = await import("./knowledge-graph.server");
    return applyKnowledgeGraphRequest(data);
  });

export const getKnowledgeGraphStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { getGraphStatistics } = await import("./knowledge-graph.server");
    return getGraphStatistics();
  });
