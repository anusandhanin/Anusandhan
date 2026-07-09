// Ingestion webhook: pulls RSS/Atom from all active content_sources with metadata.feed_url,
// summarizes items via Lovable AI, and inserts new exam_notifications.
// Called by pg_cron. Auth: shared secret via `apikey` header matching Supabase publishable key.

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/ingest-notifications")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apikey = request.headers.get("apikey") || request.headers.get("x-apikey");
        const expected = process.env.SUPABASE_PUBLISHABLE_KEY;
        if (!expected || apikey !== expected) {
          return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { "content-type": "application/json" } });
        }
        const { ingestAll } = await import("@/server/exam-hub/ingestion.server");
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 55_000);
        try {
          const results = await ingestAll(ctrl.signal);
          const totals = results.reduce(
            (acc, r) => ({ inserted: acc.inserted + r.inserted, fetched: acc.fetched + r.fetched, skipped: acc.skipped + r.skipped }),
            { inserted: 0, fetched: 0, skipped: 0 },
          );
          return new Response(JSON.stringify({ ok: true, totals, results }), { headers: { "content-type": "application/json" } });
        } catch (e) {
          return new Response(JSON.stringify({ ok: false, error: (e as Error).message }), { status: 500, headers: { "content-type": "application/json" } });
        } finally {
          clearTimeout(timer);
        }
      },
    },
  },
});
