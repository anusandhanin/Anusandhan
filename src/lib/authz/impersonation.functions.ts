/**
 * Super Admin impersonation — "safe mode".
 *
 * This module RECORDS impersonation intent server-side (open/close sessions
 * with full audit metadata) and enforces the capability + feature-flag gate.
 * The actual client experience — banner, read-only enforcement, exit button —
 * is wired in the AppShell using `getActiveImpersonation`.
 *
 * Rules:
 *   - Only super_admin. Even admin cannot impersonate.
 *   - The `impersonation` feature flag must be enabled.
 *   - Every session is written to `admin_impersonation_sessions` AND
 *     `admin_security_events` (start + end).
 *   - The active-session state is *server-authoritative*; the client asks
 *     `getActiveImpersonation()` on load. Frontend flags cannot fabricate one.
 *   - Read-only mode is enforced by refusing to run mutating server fns while
 *     an active impersonation exists for the caller (see requireNoActiveImpersonation).
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildAuthzContext, requireCap, logSecurityEvent } from "@/lib/authz/server";
import { isFeatureEnabled } from "@/lib/authz/feature-flags.functions";

export interface ImpersonationSession {
  id: string;
  actorId: string;
  targetId: string;
  targetEmail: string | null;
  targetDisplayName: string | null;
  reason: string | null;
  startedAt: string;
  endedAt: string | null;
}

async function fetchActive(admin: SupabaseClient, actorId: string): Promise<ImpersonationSession | null> {
  const { data } = await admin
    .from("admin_impersonation_sessions")
    .select("id, actor_id, target_id, reason, started_at, ended_at")
    .eq("actor_id", actorId)
    .is("ended_at", null)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return null;

  const { data: userRes } = await admin.auth.admin.getUserById(data.target_id);
  return {
    id: data.id,
    actorId: data.actor_id,
    targetId: data.target_id,
    targetEmail: userRes?.user?.email ?? null,
    targetDisplayName:
      (userRes?.user?.user_metadata?.full_name as string | undefined) ??
      (userRes?.user?.user_metadata?.name as string | undefined) ??
      null,
    reason: data.reason,
    startedAt: data.started_at,
    endedAt: data.ended_at,
  };
}

export const getActiveImpersonation = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ImpersonationSession | null> => {
    const ctx = context as { supabase: SupabaseClient; userId: string };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return fetchActive(supabaseAdmin, ctx.userId);
  });

export const startImpersonation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: { targetId: string; reason?: string }) => {
    if (!v?.targetId || typeof v.targetId !== "string") throw new Error("targetId required");
    return { targetId: v.targetId, reason: typeof v.reason === "string" ? v.reason.slice(0, 500) : undefined };
  })
  .handler(async ({ context, data }): Promise<ImpersonationSession> => {
    const authz = await buildAuthzContext(context as { supabase: SupabaseClient; userId: string });
    await requireCap(authz, "system.impersonate");
    if (!(await isFeatureEnabled(authz.ctx, "impersonation"))) {
      throw new Error("Impersonation feature flag is disabled.");
    }
    if (data.targetId === authz.ctx.userId) throw new Error("Cannot impersonate yourself.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // End any prior active session first (only one active at a time).
    await supabaseAdmin
      .from("admin_impersonation_sessions")
      .update({ ended_at: new Date().toISOString() })
      .eq("actor_id", authz.ctx.userId)
      .is("ended_at", null);

    const { data: inserted, error } = await supabaseAdmin
      .from("admin_impersonation_sessions")
      .insert({
        actor_id: authz.ctx.userId,
        target_id: data.targetId,
        reason: data.reason ?? null,
        ip: authz.meta.ip,
        user_agent: authz.meta.userAgent,
      })
      .select("id, actor_id, target_id, reason, started_at, ended_at")
      .single();
    if (error) throw new Error(error.message);

    await logSecurityEvent(authz, "impersonation_start", {
      sessionId: inserted.id, targetId: data.targetId,
    });

    const active = await fetchActive(supabaseAdmin, authz.ctx.userId);
    if (active) return active;
    return {
      id: inserted.id,
      actorId: inserted.actor_id,
      targetId: inserted.target_id,
      targetEmail: null,
      targetDisplayName: null,
      reason: inserted.reason,
      startedAt: inserted.started_at,
      endedAt: inserted.ended_at,
    };
  });

export const stopImpersonation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const authz = await buildAuthzContext(context as { supabase: SupabaseClient; userId: string });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const active = await fetchActive(supabaseAdmin, authz.ctx.userId);
    if (!active) return { ok: true as const };
    await supabaseAdmin
      .from("admin_impersonation_sessions")
      .update({ ended_at: new Date().toISOString() })
      .eq("id", active.id);
    await logSecurityEvent(authz, "impersonation_end", { sessionId: active.id, targetId: active.targetId });
    return { ok: true as const };
  });

/** Guard usable inside mutating server fns to enforce read-only mode. */
export async function requireNoActiveImpersonation(
  ctx: { supabase: SupabaseClient; userId: string },
): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const active = await fetchActive(supabaseAdmin, ctx.userId);
  if (active) {
    const err = new Error("Read-only: exit impersonation before performing this action.");
    (err as { status?: number }).status = 423; // Locked
    throw err;
  }
}
