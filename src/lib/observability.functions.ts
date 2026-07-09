/**
 * Observability server functions (Prompt 21.2).
 *
 * Admin-only. Reads the in-memory metrics/health snapshot maintained by
 * `@/integrations/monitoring`. Because Workers isolates are per-instance,
 * numbers are informational for a single isolate — good enough for the
 * internal diagnostics dashboard.
 */

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getObservabilitySnapshot, type ObservabilitySnapshot } from "@/integrations/monitoring";

type Ctx = {
  supabase: import("@supabase/supabase-js").SupabaseClient;
  userId: string;
};

async function ensureAdmin({ supabase, userId }: Ctx): Promise<void> {
  const { data: role } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!role) throw new Error("Forbidden");
}

export const getObservability = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ObservabilitySnapshot> => {
    await ensureAdmin(context as Ctx);
    return getObservabilitySnapshot();
  });
