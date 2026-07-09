// AI Workforce Dashboard — admin-only server function.
// Requires the caller to hold the `admin` role via `has_role` RPC.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { generateWorkforceDashboard } from "@/lib/workforce-dashboard.server";
import type { WorkforceDashboard } from "@/lib/schema/workforce-dashboard";

const InputSchema = z
  .object({
    agents: z.record(z.string(), z.any()).optional(),
    queues: z.record(z.string(), z.any()).optional(),
    cost: z.any().optional(),
    system: z.any().optional(),
    extra_alerts: z.array(z.any()).optional(),
  })
  .default({});

export const runWorkforceDashboard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => InputSchema.parse(data ?? {}))
  .handler(async ({ data, context }): Promise<WorkforceDashboard> => {
    const { data: isAdmin } = await context.supabase.rpc(
      "has_role" as never,
      { _user_id: context.userId, _role: "admin" } as never,
    );
    if (!isAdmin) throw new Error("Forbidden: admin role required");
    return generateWorkforceDashboard(data as Parameters<typeof generateWorkforceDashboard>[0]);
  });
