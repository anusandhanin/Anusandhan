/**
 * Admin role management + audit + invitations + bulk ops + export + bootstrap.
 *
 * Every function:
 *   1. Runs behind `requireSupabaseAuth` — no session, no entry.
 *   2. Loads the caller's roles ONCE via buildAuthzContext (per-request cache).
 *   3. Asks the shared permission matrix (`requireCap`) instead of role strings.
 *   4. Writes an immutable, hash-chained row to `role_audit_log`.
 *   5. Uses `supabaseAdmin` only AFTER authorization succeeds.
 *   6. Logs security events (permission denials, escalation attempts).
 *
 * Hard invariants enforced BOTH server-side and by the database:
 *   - super_admin cannot be granted or revoked from this surface (only via
 *     the idempotent `bootstrap_super_admin` RPC, when zero exist).
 *   - The database trigger `user_roles_super_admin_floor` blocks removal of
 *     the last super_admin regardless of how the delete is issued.
 *   - Every audit row is sealed with a SHA-256 hash chained to the previous
 *     entry; `verifyAuditChain` detects any tampering.
 */

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  type AppRole,
  type Capability,
  ROLE_ORDER,
  canRevoke,
  grantableRoles,
} from "@/lib/authz/permissions";
import {
  type AuthzContext,
  buildAuthzContext,
  requireCap,
  logSecurityEvent,
  assertValidRole,
  validRole,
} from "@/lib/authz/server";
import { requireStepUp } from "@/lib/authz/step-up";
import {
  dispatchAdminNotification,
  broadcastToSuperAdmins,
} from "@/lib/authz/notifications.functions";


// ---------------------------------------------------------------------------
// Public types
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
  isLastSuperAdmin: boolean;
}

// ---------------------------------------------------------------------------
// Audit writer (hash-chain sealed via BEFORE INSERT trigger).
// ---------------------------------------------------------------------------
async function writeAudit(
  admin: SupabaseClient,
  authz: AuthzContext,
  entry: {
    targetId: string;
    targetEmail: string | null;
    action: AuditEntry["action"];
    role: AppRole;
    previousRole: AppRole | null;
    reason?: string;
  },
) {
  const { error } = await admin.from("role_audit_log").insert({
    actor_id: authz.ctx.userId,
    target_id: entry.targetId,
    target_email: entry.targetEmail,
    action: entry.action,
    role: entry.role,
    previous_role: entry.previousRole,
    reason: entry.reason ?? null,
    ip: authz.meta.ip,
    user_agent: authz.meta.userAgent,
  });
  if (error) throw new Error(`Audit log write failed: ${error.message}`);
}

// ---------------------------------------------------------------------------
// Read APIs
// ---------------------------------------------------------------------------
export const getMyPermissions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MePermissions> => {
    const authz = await buildAuthzContext(context as { supabase: SupabaseClient; userId: string });
    const caps: Partial<Record<Capability, boolean>> = {};
    for (const c of authz.caps.set) caps[c] = true;

    let isLastSuperAdmin = false;
    if (authz.roles.includes("super_admin")) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data } = await supabaseAdmin.rpc("count_super_admins");
      isLastSuperAdmin = typeof data === "number" ? data <= 1 : false;
    }
    return {
      roles: authz.roles,
      grantable: grantableRoles(authz.roles),
      capabilities: caps as Record<Capability, boolean>,
      isLastSuperAdmin,
    };
  });

export interface ListUsersInput {
  query?: string;         // free-text: matches email, display name, uuid, partial email
  role?: AppRole;         // filter by role
  createdAfter?: string;  // ISO
  createdBefore?: string; // ISO
  lastSignInAfter?: string;
  perPage?: number;
  page?: number;
}

export const listUsersWithRoles = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: ListUsersInput | undefined) => input ?? {})
  .handler(async ({ context, data }): Promise<UserRoleRow[]> => {
    const authz = await buildAuthzContext(context as { supabase: SupabaseClient; userId: string });
    await requireCap(authz, "roles.view");

    const perPage = Math.min(Math.max(data.perPage ?? 200, 1), 500);
    const page = Math.max(data.page ?? 1, 1);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: usersRes, error: usersErr } =
      await supabaseAdmin.auth.admin.listUsers({ page, perPage });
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

    const q = (data.query ?? "").trim().toLowerCase();
    const createdAfter = data.createdAfter ? new Date(data.createdAfter).getTime() : null;
    const createdBefore = data.createdBefore ? new Date(data.createdBefore).getTime() : null;
    const lastSignInAfter = data.lastSignInAfter ? new Date(data.lastSignInAfter).getTime() : null;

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
      .filter((row) => {
        if (data.role && !row.roles.includes(data.role)) return false;
        if (createdAfter !== null && new Date(row.createdAt).getTime() < createdAfter) return false;
        if (createdBefore !== null && new Date(row.createdAt).getTime() > createdBefore) return false;
        if (lastSignInAfter !== null) {
          if (!row.lastSignInAt || new Date(row.lastSignInAt).getTime() < lastSignInAfter) return false;
        }
        if (q) {
          const hay = [row.email ?? "", row.displayName ?? "", row.userId].join(" ").toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (a.email ?? "").localeCompare(b.email ?? ""));
  });

export const listAuditLog = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AuditEntry[]> => {
    const authz = await buildAuthzContext(context as { supabase: SupabaseClient; userId: string });
    await requireCap(authz, "roles.audit.view");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("role_audit_log")
      .select("id,actor_id,target_id,target_email,action,role,previous_role,reason,ip,user_agent,created_at")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r): AuditEntry => ({
      id: r.id, actorId: r.actor_id, targetId: r.target_id, targetEmail: r.target_email,
      action: r.action as AuditEntry["action"], role: r.role as AppRole,
      previousRole: (r.previous_role ?? null) as AppRole | null,
      reason: r.reason, ip: r.ip, userAgent: r.user_agent, createdAt: r.created_at,
    }));
  });

export interface AuditExportInput {
  format?: "csv" | "json";
  since?: string;
  until?: string;
  actorId?: string;
  targetId?: string;
  action?: AuditEntry["action"];
  role?: AppRole;
  reasonContains?: string;
}

export const exportAuditLog = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: AuditExportInput | undefined) => input ?? {})
  .handler(async ({ context, data }): Promise<{ format: "csv" | "json"; body: string; count: number }> => {
    const authz = await buildAuthzContext(context as { supabase: SupabaseClient; userId: string });
    await requireCap(authz, "roles.audit.export");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let q = supabaseAdmin
      .from("role_audit_log")
      .select("id,actor_id,target_id,target_email,action,role,previous_role,reason,ip,user_agent,created_at")
      .order("created_at", { ascending: false })
      .limit(5000);
    if (data.since) q = q.gte("created_at", data.since);
    if (data.until) q = q.lte("created_at", data.until);
    if (data.actorId) q = q.eq("actor_id", data.actorId);
    if (data.targetId) q = q.eq("target_id", data.targetId);
    if (data.action) q = q.eq("action", data.action);
    if (data.role) q = q.eq("role", data.role);
    if (data.reasonContains) q = q.ilike("reason", `%${data.reasonContains}%`);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    const list = rows ?? [];

    const format = data.format === "json" ? "json" : "csv";
    if (format === "json") {
      return { format, body: JSON.stringify(list, null, 2), count: list.length };
    }
    const headers = [
      "created_at","action","role","previous_role","actor_id","target_email","target_id","reason","ip","user_agent",
    ];
    const escape = (v: unknown) => {
      const s = v == null ? "" : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const body = [
      headers.join(","),
      ...list.map((r) => headers.map((h) => escape((r as Record<string, unknown>)[h])).join(",")),
    ].join("\n");
    return { format, body, count: list.length };
  });

export interface AuditChainRow {
  id: string;
  ok: boolean;
  expected: string;
  actual: string;
  chainSeq: number;
}

export const verifyAuditChain = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ total: number; broken: AuditChainRow[] }> => {
    const authz = await buildAuthzContext(context as { supabase: SupabaseClient; userId: string });
    await requireCap(authz, "roles.audit.verify");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.rpc("role_audit_verify_chain", { _limit: 5000 });
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as Array<{
      id: string; ok: boolean; expected: string; actual: string; chain_seq: number;
    }>;
    return {
      total: rows.length,
      broken: rows
        .filter((r) => !r.ok)
        .map((r) => ({ id: r.id, ok: r.ok, expected: r.expected, actual: r.actual, chainSeq: r.chain_seq })),
    };
  });

export const listInvitations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<InvitationRow[]> => {
    const authz = await buildAuthzContext(context as { supabase: SupabaseClient; userId: string });
    await requireCap(authz, "roles.invite");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("admin_invitations")
      .select("id,email,role,status,invited_by,created_at,expires_at,accepted_at")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r): InvitationRow => ({
      id: r.id, email: r.email, role: r.role as AppRole,
      status: r.status as InvitationRow["status"], invitedBy: r.invited_by,
      createdAt: r.created_at, expiresAt: r.expires_at, acceptedAt: r.accepted_at,
    }));
  });

// ---------------------------------------------------------------------------
// Overview counts
// ---------------------------------------------------------------------------
export interface OverviewCounts {
  users: number;
  superAdmins: number;
  admins: number;
  moderators: number;
  editors: number;
  support: number;
  pendingInvites: number;
  recentRoleChanges: number;
  failedAuthorizations: number;
}

export const getOverviewCounts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<OverviewCounts> => {
    const authz = await buildAuthzContext(context as { supabase: SupabaseClient; userId: string });
    await requireCap(authz, "admin.panel.view");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.rpc("admin_overview_counts");
    if (error) throw new Error(error.message);
    const raw = (data ?? {}) as Record<string, number>;
    return {
      users: raw.users ?? 0,
      superAdmins: raw.super_admins ?? 0,
      admins: raw.admins ?? 0,
      moderators: raw.moderators ?? 0,
      editors: raw.editors ?? 0,
      support: raw.support ?? 0,
      pendingInvites: raw.pending_invites ?? 0,
      recentRoleChanges: raw.recent_role_changes ?? 0,
      failedAuthorizations: raw.failed_authorizations ?? 0,
    };
  });

// ---------------------------------------------------------------------------
// Mutations — single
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

async function performGrant(authz: AuthzContext, data: MutationInput) {
  await requireCap(authz, grantCapability(data.role));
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
  await writeAudit(supabaseAdmin, authz, {
    targetId: data.userId,
    targetEmail: userRes.user.email ?? null,
    action: "grant",
    role: data.role,
    previousRole: null,
    reason: data.reason,
  });

  // Fire-and-forget notifications: target user + all other super_admins.
  await dispatchAdminNotification({
    userId: data.userId,
    category: data.role === "admin" ? "super_admin_promoted" : "role_change",
    subject: `You were granted the "${data.role}" role`,
    body:
      `An administrator granted you the "${data.role}" role.` +
      (data.reason ? ` Reason: ${data.reason}` : "") +
      ` If this wasn't expected, contact your workspace security team.`,
    metadata: { role: data.role, actorId: authz.ctx.userId },
  });
  await broadcastToSuperAdmins({
    category: "role_change",
    subject: `Role grant: ${data.role} → ${userRes.user.email ?? data.userId}`,
    body: `Actor ${authz.ctx.userId} granted "${data.role}" to ${userRes.user.email ?? data.userId}.` +
      (data.reason ? ` Reason: ${data.reason}` : ""),
    excludeUserId: authz.ctx.userId,
    metadata: { role: data.role, targetUserId: data.userId, actorId: authz.ctx.userId },
  });
}

async function performRevoke(authz: AuthzContext, data: MutationInput) {
  if (!canRevoke(authz.roles, data.role)) {
    await logSecurityEvent(authz, "role_escalation_attempt", {
      attempted: "revoke", targetRole: data.role, targetUserId: data.userId,
    });
    const err = new Error(`Forbidden: cannot revoke "${data.role}"`);
    (err as { status?: number }).status = 403;
    throw err;
  }
  if (data.role === "super_admin") {
    throw new Error("super_admin cannot be revoked from this surface. Use the bootstrap RPC.");
  }
  if (data.role === "admin" && data.userId === authz.ctx.userId) {
    throw new Error("You cannot revoke your own admin role.");
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: userRes } = await supabaseAdmin.auth.admin.getUserById(data.userId);
  const { error } = await supabaseAdmin
    .from("user_roles")
    .delete()
    .eq("user_id", data.userId)
    .eq("role", data.role);
  if (error) throw new Error(error.message); // e.g. last-super-admin trigger

  await writeAudit(supabaseAdmin, authz, {
    targetId: data.userId,
    targetEmail: userRes?.user?.email ?? null,
    action: "revoke",
    role: data.role,
    previousRole: data.role,
    reason: data.reason,
  });

  await dispatchAdminNotification({
    userId: data.userId,
    category: "role_change",
    subject: `Your "${data.role}" role was revoked`,
    body:
      `An administrator revoked your "${data.role}" role.` +
      (data.reason ? ` Reason: ${data.reason}` : "") +
      ` If this wasn't expected, contact your workspace security team.`,
    metadata: { role: data.role, actorId: authz.ctx.userId },
  });
  await broadcastToSuperAdmins({
    category: "role_change",
    subject: `Role revoke: ${data.role} ← ${userRes?.user?.email ?? data.userId}`,
    body: `Actor ${authz.ctx.userId} revoked "${data.role}" from ${userRes?.user?.email ?? data.userId}.` +
      (data.reason ? ` Reason: ${data.reason}` : ""),
    excludeUserId: authz.ctx.userId,
    metadata: { role: data.role, targetUserId: data.userId, actorId: authz.ctx.userId },
  });
}

export const grantRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(validateMutationInput)
  .handler(async ({ context, data }) => {
    const authz = await buildAuthzContext(context as { supabase: SupabaseClient; userId: string });
    await requireStepUp(authz);
    await performGrant(authz, data);
    return { ok: true as const };
  });

export const revokeRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(validateMutationInput)
  .handler(async ({ context, data }) => {
    const authz = await buildAuthzContext(context as { supabase: SupabaseClient; userId: string });
    await requireStepUp(authz);
    await performRevoke(authz, data);
    return { ok: true as const };
  });


// ---------------------------------------------------------------------------
// Mutations — bulk (grant/revoke over N users)
// ---------------------------------------------------------------------------
interface BulkInput { userIds: string[]; role: AppRole; reason?: string }

function validateBulk(input: unknown): BulkInput {
  const v = input as Partial<BulkInput> | null;
  if (!v || !Array.isArray(v.userIds) || v.userIds.length === 0) throw new Error("userIds required");
  if (v.userIds.length > 200) throw new Error("Bulk size limited to 200 users");
  const role = assertValidRole(v.role);
  const reason = typeof v.reason === "string" ? v.reason.slice(0, 500) : undefined;
  return { userIds: v.userIds.filter((s) => typeof s === "string"), role, reason };
}

export interface BulkResult {
  ok: string[];
  failed: { userId: string; error: string }[];
}

export const bulkGrantRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(validateBulk)
  .handler(async ({ context, data }): Promise<BulkResult> => {
    const authz = await buildAuthzContext(context as { supabase: SupabaseClient; userId: string });
    await requireCap(authz, "roles.bulk");
    await requireCap(authz, grantCapability(data.role));
    await requireStepUp(authz);
    const out: BulkResult = { ok: [], failed: [] };
    for (const userId of data.userIds) {
      try {
        await performGrant(authz, { userId, role: data.role, reason: data.reason });
        out.ok.push(userId);
      } catch (e) {
        out.failed.push({ userId, error: (e as Error).message });
      }
    }
    return out;
  });

export const bulkRevokeRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(validateBulk)
  .handler(async ({ context, data }): Promise<BulkResult> => {
    const authz = await buildAuthzContext(context as { supabase: SupabaseClient; userId: string });
    await requireCap(authz, "roles.bulk");
    if (!canRevoke(authz.roles, data.role)) {
      const err = new Error(`Forbidden: cannot revoke "${data.role}"`);
      (err as { status?: number }).status = 403;
      throw err;
    }
    await requireStepUp(authz);
    const out: BulkResult = { ok: [], failed: [] };
    for (const userId of data.userIds) {
      try {
        await performRevoke(authz, { userId, role: data.role, reason: data.reason });
        out.ok.push(userId);
      } catch (e) {
        out.failed.push({ userId, error: (e as Error).message });
      }
    }
    return out;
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
    const authz = await buildAuthzContext(context as { supabase: SupabaseClient; userId: string });
    await requireCap(authz, "roles.invite");
    await requireCap(authz, grantCapability(data.role));

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Basic abuse guard: too many pending invites to the same email
    const { count: pending } = await supabaseAdmin
      .from("admin_invitations")
      .select("id", { count: "exact", head: true })
      .eq("email", data.email)
      .eq("status", "pending");
    if ((pending ?? 0) >= 5) {
      await logSecurityEvent(authz, "invitation_abuse", { email: data.email, pending });
      throw new Error("Too many pending invitations for that email. Revoke old ones first.");
    }

    const token = makeToken();
    const { data: inserted, error } = await supabaseAdmin
      .from("admin_invitations")
      .insert({ email: data.email, role: data.role, invited_by: authz.ctx.userId, token })
      .select("id,email,role,status,invited_by,created_at,expires_at,accepted_at")
      .single();
    if (error) throw new Error(error.message);

    await writeAudit(supabaseAdmin, authz, {
      targetId: authz.ctx.userId, // no user yet — actor placeholder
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
    const authz = await buildAuthzContext(context as { supabase: SupabaseClient; userId: string });
    await requireCap(authz, "roles.invite");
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
      await writeAudit(supabaseAdmin, authz, {
        targetId: authz.ctx.userId,
        targetEmail: inv.email,
        action: "invite_revoke",
        role: inv.role as AppRole,
        previousRole: null,
      });
    }
    return { ok: true as const };
  });

// ---------------------------------------------------------------------------
// Bootstrap super_admin (idempotent — only when zero exist).
// ---------------------------------------------------------------------------
export const bootstrapSuperAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: { userId?: string } | undefined) => v ?? {})
  .handler(async ({ context, data }) => {
    const ctx = context as { supabase: SupabaseClient; userId: string };
    const target = data.userId ?? ctx.userId;
    // DB helper enforces: zero super_admins AND (caller is target OR caller is admin).
    const { data: res, error } = await ctx.supabase.rpc("bootstrap_super_admin", { _user_id: target });
    if (error) throw new Error(error.message);
    return res ?? { ok: true };
  });

// backwards-compat helper for anywhere still reading role strings only
export function isKnownRole(v: string): v is AppRole {
  return (ROLE_ORDER as string[]).includes(v);
}

