/**
 * Server-side helper to enforce step-up authentication before a privileged
 * action runs. A step-up is a proof that the caller re-authenticated
 * (password re-entry or MFA challenge) in the last 5 minutes.
 *
 * Usage inside a server function handler AFTER `buildAuthzContext`:
 *
 *   const authz = await buildAuthzContext(ctx);
 *   await requireCap(authz, "roles.grant_admin");
 *   await requireStepUp(authz);           // throws 401 if no fresh proof
 *
 * Callers pass a fresh proof by calling the step-up server functions
 * (see `step-up.functions.ts`) from the client `<StepUpDialog />` right
 * before invoking the privileged mutation.
 */
import type { AuthzContext } from "@/lib/authz/server";

const STEP_UP_MAX_AGE_SECONDS = 300;

export async function requireStepUp(
  authz: AuthzContext,
  maxAgeSeconds: number = STEP_UP_MAX_AGE_SECONDS,
): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("has_fresh_step_up", {
    _user_id: authz.ctx.userId,
    _max_age_seconds: maxAgeSeconds,
  });
  if (error) throw new Error(`Step-up check failed: ${error.message}`);
  if (!data) {
    // Log a security event so denials show in the dashboard.
    try {
      await supabaseAdmin.from("admin_security_events").insert({
        actor_id: authz.ctx.userId,
        event_type: "forbidden",
        capability: null,
        ip: authz.meta.ip,
        user_agent: authz.meta.userAgent,
        detail: { reason: "step_up_required" } as never,
      });
    } catch { /* never break the primary flow */ }
    const err = new Error("Step-up authentication required");
    (err as { status?: number; code?: string }).status = 401;
    (err as { status?: number; code?: string }).code = "step_up_required";
    throw err;
  }
}

export const STEP_UP_TTL_SECONDS = STEP_UP_MAX_AGE_SECONDS;
