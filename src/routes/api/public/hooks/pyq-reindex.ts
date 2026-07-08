// PYQ Intelligence nightly reindex worker.
//
// Called by pg_cron every night (and manually from the admin dashboard).
// Steps:
//   1. Embed any unembedded pyq_questions rows.
//   2. Recompute clusters per (exam × topic) bucket in JS via greedy
//      nearest-centroid grouping.
//   3. Refresh yearly stats and concept weights via SECURITY DEFINER RPCs.
//
// Auth: /api/public/* bypasses site auth. We require a dedicated
// server-only secret (CRON_WORKER_SECRET) sent as `x-cron-secret` — the
// public anon key is NOT a credential. The actual privileged work uses
// the service-role client loaded inside the handler.

import { createFileRoute } from "@tanstack/react-router";

async function runReindex(examId?: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { runStandalone } = await import("@/lib/worker-framework.server");
  const {
    embedUnembedded,
    recomputeClusters,
    refreshAggregates,
  } = await import("@/lib/pyq-embed.server");

  const started = Date.now();
  const outcome = await runStandalone(supabaseAdmin, "pyq-reindex", async () => {
    const embed = await embedUnembedded(supabaseAdmin, { maxQuestions: 500, batchSize: 32 });
    const clusters = await recomputeClusters(supabaseAdmin, { examId });
    const aggregates = await refreshAggregates(supabaseAdmin, { examId });
    return { embed, clusters, aggregates };
  });

  if (!outcome.ok) {
    return {
      ok: false,
      exam_id: examId ?? null,
      duration_ms: Date.now() - started,
      error: outcome.error,
      category: outcome.category,
    };
  }
  return {
    ok: true,
    exam_id: examId ?? null,
    duration_ms: Date.now() - started,
    ...outcome.result,
  };
}

function authorize(request: Request): boolean {
  const expected = process.env.CRON_WORKER_SECRET;
  const provided =
    request.headers.get("x-cron-secret") ??
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    "";
  if (!expected || !provided || provided.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ provided.charCodeAt(i);
  return diff === 0;
}

async function handle(request: Request) {
  if (!authorize(request)) {
    return new Response("Unauthorized", { status: 401 });
  }

  let examId: string | undefined;
  if (request.method === "POST") {
    try {
      const body = (await request.json().catch(() => null)) as
        | { exam_id?: string; trigger?: string }
        | null;
      if (body?.exam_id) examId = body.exam_id;
    } catch {
      /* ignore malformed body */
    }
  } else {
    const url = new URL(request.url);
    const e = url.searchParams.get("exam_id");
    if (e) examId = e;
  }

  try {
    const result = await runReindex(examId);
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return new Response(JSON.stringify({ ok: false, error: message }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });
  }
}

export const Route = createFileRoute("/api/public/hooks/pyq-reindex")({
  server: {
    handlers: {
      GET: ({ request }) => handle(request),
      POST: ({ request }) => handle(request),
    },
  },
});
