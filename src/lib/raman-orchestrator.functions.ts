import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { OrchestratorEventSchema } from "@/lib/schema/raman-orchestrator";

/**
 * Public entrypoint into the Raman AI Orchestrator.
 * Accepts an event and returns a validated, deterministic execution plan.
 */
export const runRamanOrchestrator = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => OrchestratorEventSchema.parse(input))
  .handler(async ({ data }) => {
    const { orchestrate } = await import("./raman-orchestrator.server");
    return orchestrate(data);
  });

export const listRamanWorkers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { listRegisteredWorkers } = await import("./raman-orchestrator.server");
    return { workers: listRegisteredWorkers() };
  });
