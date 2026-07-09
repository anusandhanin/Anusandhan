/**
 * OCR admin server functions (Prompt 21.4).
 *
 * Admin-gated diagnostics. The heavy `ingestDocument` helper is intentionally
 * imported dynamically so it stays out of the client bundle graph.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ocrStats } from "@/integrations/ocr";

type Ctx = {
  supabase: import("@supabase/supabase-js").SupabaseClient;
  userId: string;
};

async function ensureAdmin({ supabase, userId }: Ctx): Promise<void> {
  const { data: role } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (!role) throw new Error("Forbidden");
}

export interface OcrDiagnostics {
  attempts: number;
  nativeHits: number;
  visionHits: number;
  failures: number;
  avgLatencyMs: number;
  nativeHitRatio: number;
}

export const getOcrDiagnostics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<OcrDiagnostics> => {
    await ensureAdmin(context as Ctx);
    return ocrStats();
  });
