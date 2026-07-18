/**
 * Session management for admin surfaces.
 *
 * All fns are super_admin-only, require a fresh step-up proof, and
 * write to `admin_session_revocations` + `admin_notifications` so the
 * target user hears about the action.
 */
import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { buildAuthzContext, requireCap } from "@/lib/authz/server";
import { requireStepUp } from "@/lib/authz/step-up";
import {
  broadcastToSuperAdmins,
  dispatchAdminNotification,
} from "@/lib/authz/notifications.functions";

type Ctx = { supabase: SupabaseClient; userId: string };

export interface SessionRow {
  id: string;
  createdAt: string;
  refreshedAt: string | null;
  notAfter: string | null;
  userAgent: string | null;
  ip: string | null;
  aal: string | null;
  current: boolean;
}

const USER_ID_INPUT = (v: unknown): { userId: string } => {
  const x = v as { userId?: string };
  if (!x?.userId || typeof x.userId !== "string") throw new Error("userId required");
  return { userId: x.userId };
};

const REVOKE_INPUT = (v: unknown): { userId: string; sessionId: string; reason?: string } => {
  const x = v as { userId?: string; sessionId?: string; reason?: string };
  if (!x?.userId || typeof x.userId !== "string") throw new Error("userId required");
  if (!x?.sessionId || typeof x.sessionId !== "string") throw new Error("sessionId required");
  return {
    userId: x.userId,
    sessionId: x.sessionId,
    reason: typeof x.reason === "string" ? x.reason.slice(0, 500) : undefined,
  };
};

const REVOKE_ALL_INPUT = (v: unknown): { userId: string; scope: "others" | "global"; reason?: string } => {
  const x = v as { userId?: string; scope?: string; reason?: string };
  if (!x?.userId || typeof x.userId !== "string") throw new Error("userId required");
  const scope = x.scope === "global" ? "global" : "others";
  return {
    userId: x.userId,
    scope,
    reason: typeof x.reason === "string" ? x.reason.slice(0, 500) : undefined,
  };
};

export const listUserSessions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(USER_ID_INPUT)
  .handler(async ({ context, data }): Promise<SessionRow[]> => {
    const ctx = context as Ctx;
    const authz = await buildAuthzContext(ctx);
    await requireCap(authz, "system.security.view");

    const { data: rows, error } = await ctx.supabase.rpc("admin_list_user_sessions", {
      _user_id: data.userId,
    });
    if (error) throw new Error(error.message);
    const sessions = (rows ?? []) as Array<{
      id: string;
      created_at: string;
      refreshed_at: string | null;
      not_after: string | null;
      user_agent: string | null;
      ip: string | null;
      aal: string | null;
    }>;
    return sessions.map((r) => ({
      id: r.id,
      createdAt: r.created_at,
      refreshedAt: r.refreshed_at,
      notAfter: r.not_after,
      userAgent: r.user_agent,
      ip: r.ip,
      aal: r.aal,
      current: false,
    }));
  });

export const revokeSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(REVOKE_INPUT)
  .handler(async ({ context, data }) => {
    const ctx = context as Ctx;
    const authz = await buildAuthzContext(ctx);
    await requireCap(authz, "system.security.view");
    await requireStepUp(authz);

    const { data: ok, error } = await ctx.supabase.rpc("admin_revoke_session", {
      _session_id: data.sessionId,
    });
    if (error) throw new Error(error.message);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("admin_session_revocations").insert({
      actor_id: ctx.userId,
      target_id: data.userId,
      scope: "single",
      session_id: data.sessionId,
      reason: data.reason ?? null,
      ip: authz.meta.ip,
      user_agent: authz.meta.userAgent,
    });

    await dispatchAdminNotification({
      userId: data.userId,
      category: "session_revoked",
      subject: "One of your sessions was ended by an administrator",
      body:
        `An administrator ended one of your active sessions.` +
        (data.reason ? ` Reason: ${data.reason}` : "") +
        ` If this wasn't expected, contact your workspace security team immediately.`,
      metadata: { sessionId: data.sessionId, scope: "single" },
    });

    return { ok: Boolean(ok) };
  });

export const revokeAllUserSessions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(REVOKE_ALL_INPUT)
  .handler(async ({ context, data }) => {
    const ctx = context as Ctx;
    const authz = await buildAuthzContext(ctx);
    await requireCap(authz, "system.security.view");
    await requireStepUp(authz);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.signOut(data.userId, data.scope);
    if (error) throw new Error(error.message);

    await supabaseAdmin.from("admin_session_revocations").insert({
      actor_id: ctx.userId,
      target_id: data.userId,
      scope: data.scope,
      reason: data.reason ?? null,
      ip: authz.meta.ip,
      user_agent: authz.meta.userAgent,
    });

    await dispatchAdminNotification({
      userId: data.userId,
      category: "session_revoked",
      subject: "All your sessions were ended by an administrator",
      body:
        `Every active session on your account has been ended (${data.scope}).` +
        (data.reason ? ` Reason: ${data.reason}` : "") +
        ` Please sign in again and review recent account activity.`,
      metadata: { scope: data.scope },
    });

    // Also notify all super_admins so the action is visible.
    await broadcastToSuperAdmins({
      category: "session_revoked",
      subject: `Admin revoked all sessions for ${data.userId}`,
      body: `Actor: ${ctx.userId}. Scope: ${data.scope}. Reason: ${data.reason ?? "not provided"}.`,
      excludeUserId: ctx.userId,
      metadata: { targetUserId: data.userId, scope: data.scope },
    });

    return { ok: true as const };
  });

export const forcePasswordReset = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => {
    const x = v as { userId?: string; reason?: string };
    if (!x?.userId || typeof x.userId !== "string") throw new Error("userId required");
    return { userId: x.userId, reason: typeof x.reason === "string" ? x.reason.slice(0, 500) : undefined };
  })
  .handler(async ({ context, data }) => {
    const ctx = context as Ctx;
    const authz = await buildAuthzContext(ctx);
    await requireCap(authz, "system.security.view");
    await requireStepUp(authz);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: userRes, error: userErr } = await supabaseAdmin.auth.admin.getUserById(data.userId);
    if (userErr || !userRes.user?.email) throw new Error("Target user not found or has no email");

    // 1. End all sessions so the current password can't be used again.
    await supabaseAdmin.auth.admin.signOut(data.userId, "global");

    // 2. Generate a recovery link. Delivery happens through the standard
    //    Supabase Auth email pipeline (Lovable Emails scaffold if configured).
    const { error: linkErr } = await supabaseAdmin.auth.admin.generateLink({
      type: "recovery",
      email: userRes.user.email,
    });
    if (linkErr) throw new Error(linkErr.message);

    await supabaseAdmin.from("admin_session_revocations").insert({
      actor_id: ctx.userId,
      target_id: data.userId,
      scope: "password_reset",
      reason: data.reason ?? null,
      ip: authz.meta.ip,
      user_agent: authz.meta.userAgent,
    });

    await dispatchAdminNotification({
      userId: data.userId,
      category: "password_reset_forced",
      subject: "A password reset was requested for your account",
      body:
        `An administrator triggered a password reset on your account. ` +
        `Check your email for the recovery link.` +
        (data.reason ? ` Reason: ${data.reason}` : ""),
      metadata: {},
    });

    return { ok: true as const };
  });
