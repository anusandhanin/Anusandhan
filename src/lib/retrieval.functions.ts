/**
 * Retrieval diagnostics server functions (Prompt 21.3).
 *
 * Admin-only snapshot of embedding cache stats, vector index size, and
 * recent AI telemetry (via P21.2).
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { embeddingCacheStats } from "@/integrations/embeddings";
import { vectorIndexSize } from "@/integrations/vector";
import { getObservabilitySnapshot } from "@/integrations/monitoring";

type Ctx = {
  supabase: import("@supabase/supabase-js").SupabaseClient;
  userId: string;
};

async function ensureAdmin({ supabase, userId }: Ctx): Promise<void> {
  const { data: role } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!role) throw new Error("Forbidden");
}

export interface RetrievalDiagnostics {
  cache: ReturnType<typeof embeddingCacheStats>;
  vectorCount: number;
  ai: Awaited<ReturnType<typeof getObservabilitySnapshot>>;
}

export const getRetrievalDiagnostics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<RetrievalDiagnostics> => {
    await ensureAdmin(context as Ctx);
    return {
      cache: embeddingCacheStats(),
      vectorCount: vectorIndexSize(),
      ai: await getObservabilitySnapshot(),
    };
  });
