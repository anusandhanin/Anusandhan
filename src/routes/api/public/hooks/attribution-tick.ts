/**
 * Daily maintenance cron for the Growth layer (P23.1).
 *
 * - Prunes expired referral_attributions rows.
 * - Rolls up celebration_events older than 30d.
 * - Idempotent — safe to invoke multiple times per day.
 */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/attribution-tick")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apiKey =
          request.headers.get("apikey") ?? request.headers.get("x-api-key");
        const expected = process.env.SUPABASE_PUBLISHABLE_KEY;
        if (!expected || apiKey !== expected) {
          return new Response(JSON.stringify({ error: "unauthorized" }), {
            status: 401,
            headers: { "content-type": "application/json" },
          });
        }
        const { supabaseAdmin } = await import(
          "@/integrations/supabase/client.server"
        );

        const nowIso = new Date().toISOString();
        const cutoffIso = new Date(Date.now() - 30 * 86_400_000).toISOString();

        const [pruneAttr, pruneCel] = await Promise.all([
          supabaseAdmin
            .from("referral_attributions")
            .delete()
            .lt("expires_at", nowIso)
            .is("converted_user_id", null),
          supabaseAdmin
            .from("celebration_events")
            .delete()
            .lt("created_at", cutoffIso)
            .not("seen_at", "is", null),
        ]);

        return Response.json({
          ok: true,
          attributions_pruned: pruneAttr.count ?? null,
          celebrations_pruned: pruneCel.count ?? null,
        });
      },
    },
  },
});
