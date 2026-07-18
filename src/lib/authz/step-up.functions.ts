/**
 * Step-up authentication server functions.
 *
 * Verify the caller's identity again (password re-entry or MFA challenge)
 * and record a short-lived proof row in `admin_step_up_verifications`.
 * Privileged mutations then call `requireStepUp` to enforce that a fresh
 * proof exists.
 *
 * Two verification paths:
 *   - password: caller submits current password; we re-authenticate against
 *     Supabase Auth via a fresh sign-in with a scratch client (does NOT
 *     mutate the caller's active session).
 *   - mfa/totp: caller supplies a factor_id + code; we verify via the
 *     caller's Supabase client.
 */
import { createServerFn } from "@tanstack/react-start";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { buildAuthzContext } from "@/lib/authz/server";
import type { Database } from "@/integrations/supabase/types";

type Ctx = { supabase: SupabaseClient; userId: string; claims: { email?: string } };

const PASSWORD_INPUT = (input: unknown): { password: string } => {
  const v = input as { password?: unknown } | null;
  if (!v || typeof v.password !== "string" || v.password.length < 1) {
    throw new Error("password required");
  }
  return { password: v.password };
};

const TOTP_INPUT = (input: unknown): { factorId: string; code: string; challengeId?: string } => {
  const v = input as { factorId?: unknown; code?: unknown; challengeId?: unknown } | null;
  if (!v || typeof v.factorId !== "string") throw new Error("factorId required");
  if (typeof v.code !== "string" || !/^\d{6}$/.test(v.code)) throw new Error("code must be 6 digits");
  return {
    factorId: v.factorId,
    code: v.code,
    challengeId: typeof v.challengeId === "string" ? v.challengeId : undefined,
  };
};

/**
 * Re-authenticate the caller with their current password. On success,
 * records a step-up row and returns its id + expiry.
 */
export const requestPasswordStepUp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(PASSWORD_INPUT)
  .handler(async ({ context, data }) => {
    const ctx = context as Ctx;
    const authz = await buildAuthzContext(ctx);
    const email = ctx.claims?.email;
    if (!email) throw new Error("Session missing email — cannot re-authenticate");

    // Scratch client: verifies credentials without touching the caller's session.
    const scratch = createClient<Database>(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_PUBLISHABLE_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false, storage: undefined } },
    );
    const { error } = await scratch.auth.signInWithPassword({ email, password: data.password });
    if (error) {
      // Denials are auditable.
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.from("admin_security_events").insert({
        actor_id: ctx.userId,
        event_type: "auth_failed",
        capability: null,
        ip: authz.meta.ip,
        user_agent: authz.meta.userAgent,
        detail: { reason: "step_up_password_wrong" } as never,
      });
      throw new Error("Invalid password");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error: insErr } = await supabaseAdmin
      .from("admin_step_up_verifications")
      .insert({
        user_id: ctx.userId,
        method: "password",
        ip: authz.meta.ip,
        user_agent: authz.meta.userAgent,
      })
      .select("id, verified_at, expires_at")
      .single();
    if (insErr) throw new Error(insErr.message);
    return { id: row.id, verifiedAt: row.verified_at, expiresAt: row.expires_at };
  });

/**
 * Verify a TOTP factor for the caller. Client-side must have called
 * `supabase.auth.mfa.challenge({ factorId })` first and passed the
 * challenge id along with the 6-digit code.
 */
export const requestTotpStepUp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(TOTP_INPUT)
  .handler(async ({ context, data }) => {
    const ctx = context as Ctx;
    const authz = await buildAuthzContext(ctx);

    let challengeId = data.challengeId;
    if (!challengeId) {
      const { data: ch, error: chErr } = await ctx.supabase.auth.mfa.challenge({ factorId: data.factorId });
      if (chErr || !ch) throw new Error(chErr?.message ?? "Could not start MFA challenge");
      challengeId = ch.id;
    }

    const { error } = await ctx.supabase.auth.mfa.verify({
      factorId: data.factorId,
      challengeId,
      code: data.code,
    });
    if (error) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.from("admin_security_events").insert({
        actor_id: ctx.userId,
        event_type: "auth_failed",
        capability: null,
        ip: authz.meta.ip,
        user_agent: authz.meta.userAgent,
        detail: { reason: "step_up_totp_failed" } as never,
      });
      throw new Error("Invalid MFA code");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error: insErr } = await supabaseAdmin
      .from("admin_step_up_verifications")
      .insert({
        user_id: ctx.userId,
        method: "totp",
        ip: authz.meta.ip,
        user_agent: authz.meta.userAgent,
      })
      .select("id, verified_at, expires_at")
      .single();
    if (insErr) throw new Error(insErr.message);
    return { id: row.id, verifiedAt: row.verified_at, expiresAt: row.expires_at };
  });

/**
 * Return the caller's step-up state so the client knows whether it needs
 * to prompt for password/MFA before the next privileged action.
 */
export const getStepUpStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const ctx = context as Ctx;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("admin_step_up_verifications")
      .select("verified_at, expires_at, method")
      .eq("user_id", ctx.userId)
      .is("consumed_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("verified_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!data) return { fresh: false as const };
    return {
      fresh: true as const,
      method: data.method as "password" | "totp" | "mfa",
      verifiedAt: data.verified_at as string,
      expiresAt: data.expires_at as string,
    };
  });
