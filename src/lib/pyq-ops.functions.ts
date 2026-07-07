// Slice 10 — PYQ Ops server-fn wrappers (admin only).

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

async function assertAdmin(supabase: any, userId: string) {
  const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!data) throw new Error("Forbidden: admin only");
}

const OptionalExam = z.object({ exam_id: z.string().uuid().nullable().optional() });

export const opsCoverageStats = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => OptionalExam.parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { coverageStats } = await import("@/lib/pyq-ops.server");
    return coverageStats(context.supabase, data.exam_id ?? null);
  });

export const opsIntelligenceSignals = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => OptionalExam.parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { intelligenceSignals } = await import("@/lib/pyq-ops.server");
    return intelligenceSignals(context.supabase, data.exam_id ?? null);
  });

const ClustersInput = z.object({
  exam_id: z.string().uuid().nullable().optional(),
  search: z.string().nullable().optional(),
  limit: z.number().int().min(1).max(100).default(25),
  offset: z.number().int().min(0).default(0),
});

export const opsListClusters = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => ClustersInput.parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { listClusters } = await import("@/lib/pyq-ops.server");
    return listClusters(context.supabase, {
      exam_id: data.exam_id ?? null,
      search: data.search ?? null,
      limit: data.limit,
      offset: data.offset,
    });
  });

export const opsCoverageGaps = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => OptionalExam.parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { coverageGaps } = await import("@/lib/pyq-ops.server");
    return coverageGaps(context.supabase, data.exam_id ?? null);
  });

export const opsWorkerHealth = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { workerHealth } = await import("@/lib/pyq-ops.server");
    return workerHealth(context.supabase);
  });

export const opsAnalyticsSummary = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { analyticsSummary } = await import("@/lib/pyq-ops.server");
    return analyticsSummary(context.supabase);
  });

const SearchInput = z.object({ query: z.string().min(1).max(200), limit: z.number().int().min(1).max(20).default(8) });
export const opsGlobalSearch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => SearchInput.parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { globalSearch } = await import("@/lib/pyq-ops.server");
    return globalSearch(context.supabase, data.query, data.limit);
  });

const AuditInput = z.object({ limit: z.number().int().min(1).max(200).default(50) });
export const opsAuditLog = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => AuditInput.parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { auditLog } = await import("@/lib/pyq-ops.server");
    return auditLog(context.supabase, data.limit);
  });

export const opsRetryFailedJobs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { retryFailedJobs, logMaintenance } = await import("@/lib/pyq-ops.server");
    const result = await retryFailedJobs(context.supabase);
    await logMaintenance(context.supabase, context.userId, "retry_failed_jobs", result);
    return result;
  });

export const opsRefreshConceptWeights = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => OptionalExam.parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { refreshConceptWeightsAction, logMaintenance } = await import("@/lib/pyq-ops.server");
    const result = await refreshConceptWeightsAction(context.supabase, data.exam_id ?? null);
    await logMaintenance(context.supabase, context.userId, "refresh_concept_weights", { exam_id: data.exam_id ?? null, ...result });
    return result;
  });

const ReindexInput = z.object({ exam_id: z.string().uuid().nullable().optional() });
export const opsTriggerReindex = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => ReindexInput.parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const anonKey = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "";
    const projectRef = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? "";
    const base = projectRef ? new URL(projectRef).origin.replace(".supabase.co", ".lovable.app") : "";
    // Fallback: call our own /api/public/hooks/pyq-reindex via same-origin fetch if we have a host.
    try {
      const url = `${new URL(process.env.APP_URL ?? "http://localhost:8080").origin}/api/public/hooks/pyq-reindex`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", apikey: anonKey },
        body: JSON.stringify({ exam_id: data.exam_id ?? null, trigger: "admin" }),
      });
      const body = await res.json().catch(() => ({ ok: false }));
      const { logMaintenance } = await import("@/lib/pyq-ops.server");
      await logMaintenance(context.supabase, context.userId, "reindex", { exam_id: data.exam_id ?? null, status: res.status });
      return { ok: res.ok, status: res.status, body };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err), base };
    }
  });
