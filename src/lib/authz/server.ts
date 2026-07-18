/**
 * Server-side helpers shared by every admin server function.
 *
 * Centralized so every mutation goes through the SAME:
 *   - caller role load (cached per request)
 *   - capability enforcement
 *   - request-metadata capture
 *   - security-event logging (for permission denials)
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { getRequestHeader } from "@tanstack/react-start/server";
import {
  type AppRole,
  type Capability,
  type CapabilityCache,
  buildCapabilityCache,
  cachedCan,
  ROLE_ORDER,
} from "@/lib/authz/permissions";

export type Ctx = { supabase: SupabaseClient; userId: string };

export interface AuthzContext {
  ctx: Ctx;
  roles: AppRole[];
  caps: CapabilityCache;
  meta: { ip: string | null; userAgent: string | null };
}

export function requestMeta(): { ip: string | null; userAgent: string | null } {
  try {
    const ua = getRequestHeader("user-agent") ?? null;
    const fwd = getRequestHeader("x-forwarded-for") ?? getRequestHeader("cf-connecting-ip") ?? null;
    const ip = fwd?.split(",")[0]?.trim() ?? null;
    return { ip, userAgent: ua };
  } catch {
    return { ip: null, userAgent: null };
  }
}

/**
 * Load the caller's roles ONCE, build the capability cache, capture request
 * metadata. Use this at the top of every admin server function instead of
 * re-querying user_roles.
 */
export async function buildAuthzContext(ctx: Ctx): Promise<AuthzContext> {
  const { data, error } = await ctx.supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", ctx.userId);
  if (error) throw new Error(`Cannot load caller roles: ${error.message}`);
  const roles = (data ?? [])
    .map((r) => r.role as AppRole)
    .filter((r) => (ROLE_ORDER as string[]).includes(r));
  return { ctx, roles, caps: buildCapabilityCache(roles), meta: requestMeta() };
}

/**
 * Throw a 403-shaped error AND log a security event for observability.
 * Uses supabaseAdmin so the event lands even when the caller can't SELECT it.
 */
export async function requireCap(
  authz: AuthzContext,
  capability: Capability,
): Promise<void> {
  if (cachedCan(authz.caps, capability)) return;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("admin_security_events").insert({
    actor_id: authz.ctx.userId,
    event_type: "permission_denied",
    capability,
    ip: authz.meta.ip,
    user_agent: authz.meta.userAgent,
    detail: { roles: authz.roles } as never,
  });
  const err = new Error(`Forbidden: capability "${capability}" not granted`);
  (err as { status?: number; capability?: Capability }).status = 403;
  (err as { status?: number; capability?: Capability }).capability = capability;
  throw err;
}

export async function logSecurityEvent(
  authz: AuthzContext,
  eventType:
    | "auth_failed" | "forbidden" | "invitation_abuse" | "invitation_expired"
    | "suspicious_ip" | "role_escalation_attempt" | "permission_denied"
    | "impersonation_start" | "impersonation_end",
  detail: Record<string, unknown> = {},
  capability?: Capability,
): Promise<void> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("admin_security_events").insert({
      actor_id: authz.ctx.userId,
      event_type: eventType,
      capability: capability ?? null,
      ip: authz.meta.ip,
      user_agent: authz.meta.userAgent,
      detail: detail as never,
    });
  } catch {
    // never let audit failures break the primary flow
  }
}

export function validRole(v: unknown): v is AppRole {
  return typeof v === "string" && (ROLE_ORDER as string[]).includes(v);
}

export function assertValidRole(v: unknown): AppRole {
  if (!validRole(v)) throw new Error("Unsupported role");
  return v;
}
