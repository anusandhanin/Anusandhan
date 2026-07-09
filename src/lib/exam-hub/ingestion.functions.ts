// Admin-only manual ingestion trigger. Callable from the admin UI to backfill a single source
// or run the full ingestion pipeline without waiting for cron.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const runIngestion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { sourceSlug?: string }) => input)
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Forbidden");
    const { ingestAll, ingestSource } = await import("@/server/exam-hub/ingestion.server");
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 55_000);
    try {
      const results = data.sourceSlug
        ? [await ingestSource(data.sourceSlug, ctrl.signal)]
        : await ingestAll(ctrl.signal);
      return { ok: true as const, results };
    } finally {
      clearTimeout(timer);
    }
  });
