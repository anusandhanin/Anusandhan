// Agent Runtime worker endpoint — called by pg_cron every minute.
// Leases up to N jobs and executes one step per lease.

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/agent-runtime-tick")({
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
          const body = (await request.json().catch(() => ({}))) as { limit?: number };
          const { tickAgentRuntime } = await import(
            "@/lib/agent-runtime/executor.server"
          );
          const result = await tickAgentRuntime({ limit: body.limit });
          return Response.json({ ok: true, ...result });
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          console.error("[agent-runtime-tick] failed", message);
          return new Response(JSON.stringify({ error: message }), {
            status: 500,
            headers: { "content-type": "application/json" },
          });
        }
      },
      GET: async () =>
        Response.json({ ok: true, hint: "POST with apikey to tick the runtime" }),
    },
  },
});
