import { createFileRoute } from "@tanstack/react-router";

// Public cron endpoint — verifies caller with the anon apikey header,
// then dispatches the ingestion runner. All heavy work lives in
// runner.server.ts (server-only module).
export const Route = createFileRoute("/api/public/hooks/ingest-notifications")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apikey = request.headers.get("apikey") ?? request.headers.get("x-apikey");
        const expected =
          process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_ANON_KEY;
        if (!expected || apikey !== expected) {
          return new Response(JSON.stringify({ error: "unauthorized" }), {
            status: 401,
            headers: { "content-type": "application/json" },
          });
        }

        try {
          const body = (await request.json().catch(() => ({}))) as {
            source?: string;
          };
          const { runAllEnabledSources, runIngestionForSource } = await import(
            "@/server/exam-hub/ingestion/runner.server"
          );

          if (body.source) {
            const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
            const { data, error } = await supabaseAdmin
              .from("notification_ingestion_sources")
              .select("id, slug, adapter, base_url, category, config")
              .eq("slug", body.source)
              .maybeSingle();
            if (error) throw error;
            if (!data) {
              return new Response(JSON.stringify({ error: "source not found" }), {
                status: 404,
                headers: { "content-type": "application/json" },
              });
            }
            const result = await runIngestionForSource(data);
            return Response.json({ ok: true, [data.slug]: result });
          }

          const results = await runAllEnabledSources();
          return Response.json({ ok: true, results });
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          console.error("[ingest-notifications] failed", message);
          return new Response(JSON.stringify({ error: message }), {
            status: 500,
            headers: { "content-type": "application/json" },
          });
        }
      },
      GET: async () =>
        Response.json({ ok: true, hint: "POST with apikey to run ingestion" }),
    },
  },
});
