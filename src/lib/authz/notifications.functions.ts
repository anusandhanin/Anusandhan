/**
 * Admin notifications — in-app inbox + email-dispatch queue.
 *
 * Persist notifications for admin-facing events (role changes, super_admin
 * promotions, new sign-ins, new devices, session revocations, MFA changes,
 * forced password resets). The row lives in `admin_notifications` and
 * carries an `email_status` field that a downstream worker can pick up to
 * dispatch email through Lovable Emails once the email domain is configured.
 *
 * All dispatch helpers are safe to call from other server functions and
 * MUST NOT throw — a notification failure should never break the primary
 * flow that triggered it.
 */
import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Ctx = { supabase: SupabaseClient; userId: string };

export type NotificationCategory =
  | "role_change"
  | "super_admin_promoted"
  | "new_login"
  | "new_device"
  | "session_revoked"
  | "password_reset_forced"
  | "mfa_enrolled"
  | "mfa_removed";

export interface DispatchInput {
  userId: string;
  category: NotificationCategory;
  subject: string;
  body: string;
  metadata?: Record<string, unknown>;
  channel?: "in_app" | "email" | "both";
}

/**
 * Server-only helper. Import inside handler bodies.
 */
export async function dispatchAdminNotification(input: DispatchInput): Promise<void> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("admin_notifications").insert({
      user_id: input.userId,
      channel: input.channel ?? "both",
      category: input.category,
      subject: input.subject.slice(0, 200),
      body: input.body.slice(0, 4000),
      metadata: (input.metadata ?? {}) as never,
    });
  } catch {
    // notifications must never break a primary action
  }
}

/**
 * Broadcast a notification to every super_admin (except optionally excluded).
 */
export async function broadcastToSuperAdmins(
  input: Omit<DispatchInput, "userId"> & { excludeUserId?: string },
): Promise<void> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("user_roles")
      .select("user_id")
      .eq("role", "super_admin");
    const targets = (data ?? []).map((r) => r.user_id as string).filter((id) => id !== input.excludeUserId);
    if (targets.length === 0) return;
    await supabaseAdmin.from("admin_notifications").insert(
      targets.map((uid) => ({
        user_id: uid,
        channel: input.channel ?? "both",
        category: input.category,
        subject: input.subject.slice(0, 200),
        body: input.body.slice(0, 4000),
        metadata: (input.metadata ?? {}) as never,
      })),
    );
  } catch { /* swallow */ }
}

// ---------------------------------------------------------------------------
// Server functions (in-app inbox)
// ---------------------------------------------------------------------------
export const listMyNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const ctx = context as Ctx;
    const { data, error } = await ctx.supabase
      .from("admin_notifications")
      .select("id, category, subject, body, metadata, read_at, created_at, email_status")
      .eq("user_id", ctx.userId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const markNotificationRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => {
    const x = v as { id?: string; all?: boolean };
    return { id: typeof x?.id === "string" ? x.id : null, all: x?.all === true };
  })
  .handler(async ({ context, data }) => {
    const ctx = context as Ctx;
    if (data.all) {
      const { error } = await ctx.supabase
        .from("admin_notifications")
        .update({ read_at: new Date().toISOString() })
        .is("read_at", null)
        .eq("user_id", ctx.userId);
      if (error) throw new Error(error.message);
      return { ok: true as const };
    }
    if (!data.id) throw new Error("id required");
    const { error } = await ctx.supabase
      .from("admin_notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("user_id", ctx.userId);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const unreadNotificationCount = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const ctx = context as Ctx;
    const { count } = await ctx.supabase
      .from("admin_notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", ctx.userId)
      .is("read_at", null);
    return { count: count ?? 0 };
  });
