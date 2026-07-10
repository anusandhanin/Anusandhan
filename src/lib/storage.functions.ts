/**
 * Storage diagnostics server functions (Prompt 21.6).
 */

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getStorageStats, listObjects } from "@/integrations/storage";

type Ctx = {
  supabase: import("@supabase/supabase-js").SupabaseClient;
  userId: string;
};

async function ensureAdmin({ supabase, userId }: Ctx): Promise<void> {
  const { data: role } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!role) throw new Error("Forbidden");
}

export const getStorageDiagnostics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context as Ctx);
    const stats = getStorageStats();
    const recent = listObjects().slice(-20).reverse().map((o) => ({
      id: o.id,
      kind: o.metadata.kind,
      size: o.metadata.size,
      version: o.metadata.version,
      lifecycle: o.metadata.lifecycle,
      updatedAt: o.metadata.updatedAt,
    }));
    return { stats, recent };
  });
