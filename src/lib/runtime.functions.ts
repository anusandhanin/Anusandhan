/**
 * Runtime diagnostics server functions (Prompt 21.7).
 */

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { centerStats, listAttempts } from "@/integrations/notifications/center";
import { subscriptionStats } from "@/integrations/notifications/webpush";
import { queueStats, listJobs } from "@/integrations/jobs/queue";
import { deadLetterCount, listDeadLetters } from "@/integrations/jobs/dead-letter";
import { workerCounters, listRegisteredJobs } from "@/integrations/jobs/worker";
import { listRecurring } from "@/integrations/jobs/scheduler";
import { flagStats, listFlags } from "@/integrations/feature-flags";
import { eventStats, listRecentEvents } from "@/integrations/events";

type Ctx = {
  supabase: import("@supabase/supabase-js").SupabaseClient;
  userId: string;
};

async function ensureAdmin({ supabase, userId }: Ctx): Promise<void> {
  const { data: role } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!role) throw new Error("Forbidden");
}

export const getRuntimeDiagnostics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context as Ctx);
    return {
      notifications: {
        stats: centerStats(),
        subscriptions: subscriptionStats(),
        recentAttempts: listAttempts().slice(0, 25).map((a) => ({
          id: a.id,
          channel: a.channel,
          status: a.status,
          latencyMs: a.latencyMs ?? null,
          attemptedAt: a.attemptedAt,
        })),
      },
      jobs: {
        stats: queueStats(),
        worker: workerCounters(),
        dead: deadLetterCount(),
        recentDead: listDeadLetters().slice(0, 10).map((j) => ({
          id: j.id, type: j.type, attempts: j.attempts, lastError: j.lastError ?? null, updatedAt: j.updatedAt,
        })),
        registered: listRegisteredJobs(),
        recurring: listRecurring().map((r) => ({ key: r.key, everyMs: r.everyMs, nextAt: r.nextAt })),
        recent: listJobs().slice(-10).reverse().map((j) => ({
          id: j.id, type: j.type, status: j.status, attempts: j.attempts, runAt: j.runAt,
        })),
      },
      events: {
        stats: eventStats(),
        recent: listRecentEvents().slice(0, 20).map((e) => ({ id: e.id, type: String(e.type), timestamp: e.timestamp })),
      },
      flags: {
        stats: flagStats(),
        flags: listFlags().map((f) => ({ key: f.key, enabled: f.enabled, killSwitch: !!f.killSwitch, updatedAt: f.updatedAt })),
      },
    };
  });
