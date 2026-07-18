/**
 * Admin role management + audit + invitations.
 *
 * Every function:
 *   1. Runs behind `requireSupabaseAuth` — no session, no entry.
 *   2. Loads the caller's roles and asks the shared permission matrix
 *      (`requireCapability`) instead of hard-coding role strings.
 *   3. Writes an immutable row to `role_audit_log` for every change.
 *   4. Uses `supabaseAdmin` only AFTER authorization succeeds.
 *
 * The frontend cannot bypass any of this: the UI hides controls, but the
 * server re-validates every call and rejects unauthorized requests.
 */

import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  type AppRole,
  type Capability,
  ROLE_ORDER,
  canRevoke,
  grantableRoles,
  requireCapability,
  can,
} from "@/lib/authz/permissions";

type Ctx = { supabase: SupabaseClient; userId: string };

// ---------------------------------------------------------------------------
// Types returned to the client
// ---------------------------------------------------------------------------
export interface UserRoleRow {
  userId: string;
  email: string | null;
  displayName: string | null;
  createdAt: string;
  lastSignInAt: string | null;
  roles: AppRole[];
}

export interface AuditEntry {
  id: string;
  actorId: string | null;
  targetId: string;
  targetEmail: string | null;
  action: "grant" | "revoke" | "invite" | "invite_accept" | "invite_revoke";
  role: AppRole;
  previousRole: AppRole | null;
  reason: string | null;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface InvitationRow {
  id: string;
  email: string;
  role: AppRole;
  status: "pending" | "accepted" | "revoked" | "expired";
  invitedBy: string | null;
  createdAt: string;
  expiresAt: string;
  acceptedAt: string | null;
}

export interface MePermissions {
  roles: AppRole[];
  grantable: AppRole[];
  capabilities: Record<Capability, boolean>;
}

// ---------------------------------------------------------------------------
// Internals
// ---------------------------------------------------------------------------
async function loadCallerRoles(ctx: Ctx): Promise<AppRole[]> {
  const { data, error } = await ctx.supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", ctx.userId);
  if (error) throw new Error(`Cannot load caller roles: ${error.message}`);
  return (data ?? []).map((r) => r.role as AppRole);
}

function requestMeta(): { ip: string | null; userAgent: string | null } {
  try {
    const ua = getRequestHeader("user-agent") ?? null;
    const fwd = getRequestHeader("x-forwarded-for") ?? getRequestHeader("cf-connecting-ip") ?? null;
    const ip = fwd?.split(",")[0]?.trim() ?? null;
    return { ip, userAgent: ua };
  } catch {
    return { ip: null, userAgent: null };
  }
}

async function writeAudit(
  admin: SupabaseClient,
  entry: {
    actorId: string;
    targetId: string;
    targetEmail: string | null;
    action: AuditEntry["action"];
    role: AppRole;
    previousRole: AppRole | null;
    reason?: string;
  },
) {
  const meta = requestMeta();
  const { error } = await admin.from("role_audit_log").insert({
    actor_id: entry.actorId,
    target_id: entry.targetId,
    target_email: entry.targetEmail,
    action: entry.action,
    role: entry.role,
    previous_role: entry.previousRole,
    reason: entry.reason ?? null,
    ip: meta.ip,
    user_agent: meta.userAgent,
  });
  if (error) throw new Error(`Audit log write failed: ${error.message}`);
}

function validRole(v: unknown): v is AppRole {
  return typeof v === "string" && (ROLE_ORDER as string[]).includes(v);
}

function assertValidRole(v: unknown): AppRole {
  if (!validRole(v)) throw new Error("Unsupported role");
  return v;
}

// ---------------------------------------------------------------------------
// Read APIs
// ---------------------------------------------------------------------------
export const getMyPermissions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MePermissions> => {
    const roles = await loadCallerRoles(context as Ctx);
    const caps: Record<string, boolean> = {};
    const ALL: Capability[] = [
      "roles.view", "roles.grant_admin", "roles.grant_moderator",
      "roles.grant_editor", "roles.grant_support", "roles.revoke_admin",
      "roles.revoke_lower", "roles.invite", "roles.audit.view",
      "admin.panel.view", "admin.content.manage", "admin.moderation.act",
      "admin.support.tools",
    ];
    for (const c of ALL) caps[c] = can(roles, c);
    return {
      roles,
      grantable: grantableRoles(roles),
      capabilities: caps as Record<Capability, boolean>,
    };
  });

export const listUsersWithRoles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<UserRoleRow[]> => {
    const roles = await loadCallerRoles(context as Ctx);
    requireCapability(roles, "roles.view");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: usersRes, error: usersErr } = await supabaseAdmin.auth.admin.listUsers({
      page: 1, perPage: 200,
    });
    if (usersErr) throw new Error(usersErr.message);

    const { data: rolesRes, error: rolesErr } = await supabaseAdmin
      .from("user_roles")
      .select("user_id, role");
    if (rolesErr) throw new Error(rolesErr.message);

    const rolesByUser = new Map<string, AppRole[]>();
    for (const r of rolesRes ?? []) {
      const arr = rolesByUser.get(r.user_id) ?? [];
      if (validRole(r.role)) arr.push(r.role);
      rolesByUser.set(r.user_id, arr);
    }

    return (usersRes.users ?? [])
      .map((u): UserRoleRow => ({
        userId: u.id,
        email: u.email ?? null,
        displayName:
          (u.user_metadata?.full_name as string | undefined) ??
          (u.user_metadata?.name as string | undefined) ??
          null,
        createdAt: u.created_at,
        lastSignInAt: u.last_sign_in_at ?? null,
        roles: rolesByUser.get(u.id) ?? [],
      }))
      .sort((a, b) => (a.email ?? "").localeCompare(b.email ?? ""));
  });

export const listAuditLog = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AuditEntry[]> => {
    const roles = await loadCallerRoles(context as Ctx);
    requireCapability(roles, "roles.audit.view");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("role_audit_log")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r): AuditEntry => ({
      id: r.id,
      actorId: r.actor_id,
      targetId: r.target_id,
      targetEmail: r.target_email,
      action: r.action as AuditEntry["action"],
      role: r.role as AppRole,
      previousRole: (r.previous_role ?? null) as AppRole | null,
      reason: r.reason,
      ip: r.ip,
      userAgent: r.user_agent,
      createdAt: r.created_at,
    }));
  });

export const listInvitations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<InvitationRow[]> => {
    const roles = await loadCallerRoles(context as Ctx);
    requireCapability(roles, "roles.invite");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("admin_invitations")
      .select("id,email,role,status,invited_by,created_at,expires_at,accepted_at")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r): InvitationRow => ({
      id: r.id,
      email: r.email,
      role: r.role as AppRole,
      status: r.status as InvitationRow["status"],
      invitedBy: r.invited_by,
      createdAt: r.created_at,
      expiresAt: r.expires_at,
      acceptedAt: r.accepted_at,
    }));
  });

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------
type MutationInput = { userId: string; role: AppRole; reason?: string };

function validateMutationInput(input: unknown): MutationInput {
  const v = input as Partial<MutationInput> | null;
  if (!v?.userId || typeof v.userId !== "string") throw new Error("userId required");
  const role = assertValidRole(v.role);
  const reason = typeof v.reason === "string" ? v.reason.slice(0, 500) : undefined;
  return { userId: v.userId, role, reason };
}

function grantCapability(role: AppRole): Capability {
  if (role === "admin") return "roles.grant_admin";
  if (role === "moderator") return "roles.grant_moderator";
  if (role === "editor") return "roles.grant_editor";
  if (role === "support") return "roles.grant_support";
  throw new Error(`Role "${role}" is not grantable via this UI`);
}

export const grantRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(validateMutationInput)
  .handler(async ({ context, data }) => {
    const ctx = context as Ctx;
    const actorRoles = await loadCallerRoles(ctx);
    requireCapability(actorRoles, grantCapability(data.role));

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: userRes, error: userErr } =
      await supabaseAdmin.auth.admin.getUserById(data.userId);
    if (userErr || !userRes.user) throw new Error("Target user not found");

    const { error } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: data.userId, role: data.role });
    if (error && !/duplicate key|unique/i.test(error.message)) {
      throw new Error(error.message);
    }

    await writeAudit(supabaseAdmin, {
      actorId: ctx.userId,
      targetId: data.userId,
      targetEmail: userRes.user.email ?? null,
      action: "grant",
      role: data.role,
      previousRole: null,
      reason: data.reason,
    });
    return { ok: true as const };
  });

export const revokeRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(validateMutationInput)
  .handler(async ({ context, data }) => {
    const ctx = context as Ctx;
    const actorRoles = await loadCallerRoles(ctx);
    if (!canRevoke(actorRoles, data.role)) {
      const err = new Error(`Forbidden: cannot revoke "${data.role}"`);
      (err as { status?: number }).status = 403;
      throw err;
    }
    if (data.role === "admin" && data.userId === ctx.userId) {
      throw new Error("You cannot revoke your own admin role.");
    }
    if (data.role === "super_admin") {
      throw new Error("super_admin cannot be revoked from this surface.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: userRes } = await supabaseAdmin.auth.admin.getUserById(data.userId);

    const { error } = await supabaseAdmin
      .from("user_roles")
      .delete()
      .eq("user_id", data.userId)
      .eq("role", data.role);
    if (error) throw new Error(error.message);

    await writeAudit(supabaseAdmin, {
      actorId: ctx.userId,
      targetId: data.userId,
      targetEmail: userRes?.user?.email ?? null,
      action: "revoke",
      role: data.role,
      previousRole: data.role,
      reason: data.reason,
    });
    return { ok: true as const };
  });

// ---------------------------------------------------------------------------
// Invitations
// ---------------------------------------------------------------------------
type InviteInput = { email: string; role: AppRole; reason?: string };

function validateInvite(input: unknown): InviteInput {
  const v = input as Partial<InviteInput> | null;
  const email = typeof v?.email === "string" ? v.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Valid email required");
  if (email.length > 254) throw new Error("Email too long");
  const role = assertValidRole(v?.role);
  const reason = typeof v?.reason === "string" ? v.reason.slice(0, 500) : undefined;
  return { email, role, reason };
}

function makeToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export const createInvitation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(validateInvite)
  .handler(async ({ context, data }) => {
    const ctx = context as Ctx;
    const actorRoles = await loadCallerRoles(ctx);
    requireCapability(actorRoles, "roles.invite");
    // Also enforce the target role is one the actor can grant.
    requireCapability(actorRoles, grantCapability(data.role));

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const token = makeToken();
    const { data: inserted, error } = await supabaseAdmin
      .from("admin_invitations")
      .insert({
        email: data.email,
        role: data.role,
        invited_by: ctx.userId,
        token,
      })
      .select("id,email,role,status,invited_by,created_at,expires_at,accepted_at")
      .single();
    if (error) throw new Error(error.message);

    await writeAudit(supabaseAdmin, {
      actorId: ctx.userId,
      targetId: ctx.userId, // no user yet; use actor as placeholder to satisfy NOT NULL
      targetEmail: data.email,
      action: "invite",
      role: data.role,
      previousRole: null,
      reason: data.reason,
    });

    return {
      id: inserted.id,
      email: inserted.email,
      role: inserted.role as AppRole,
      status: inserted.status as InvitationRow["status"],
      invitedBy: inserted.invited_by,
      createdAt: inserted.created_at,
      expiresAt: inserted.expires_at,
      acceptedAt: inserted.accepted_at,
      // The token is returned ONCE so the admin can share the invite link.
      token,
    };
  });

export const revokeInvitation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: { id: string }) => {
    if (!v?.id) throw new Error("id required");
    return v;
  })
  .handler(async ({ context, data }) => {
    const ctx = context as Ctx;
    const actorRoles = await loadCallerRoles(ctx);
    requireCapability(actorRoles, "roles.invite");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: inv } = await supabaseAdmin
      .from("admin_invitations")
      .select("email, role")
      .eq("id", data.id)
      .maybeSingle();
    const { error } = await supabaseAdmin
      .from("admin_invitations")
      .update({ status: "revoked" })
      .eq("id", data.id)
      .eq("status", "pending");
    if (error) throw new Error(error.message);

    if (inv) {
      await writeAudit(supabaseAdmin, {
        actorId: ctx.userId,
        targetId: ctx.userId,
        targetEmail: inv.email,
        action: "invite_revoke",
        role: inv.role as AppRole,
        previousRole: null,
      });
    }
    return { ok: true as const };
  });
