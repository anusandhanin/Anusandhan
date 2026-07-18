/**
 * Centralized permission matrix.
 *
 * Features authorize by CAPABILITY (e.g. `roles.grant_admin`), not by
 * hard-coded role strings. Every server function that needs an authorization
 * check should call `requireCapability` — never inline `has_role` checks in
 * new code paths.
 *
 * Rank ordering:
 *   super_admin (100) > admin (90) > moderator (60) > editor (40)
 *   > support (30) > student (10)
 *
 * All checks are also defended in the database via RLS and SECURITY DEFINER
 * functions. This module is the CLIENT/SERVER shared contract that keeps
 * authorization decisions consistent.
 */

export type AppRole =
  | "super_admin"
  | "admin"
  | "moderator"
  | "editor"
  | "support"
  | "student";

export const ROLE_ORDER: AppRole[] = [
  "super_admin",
  "admin",
  "moderator",
  "editor",
  "support",
  "student",
];

export const ROLE_RANK: Record<AppRole, number> = {
  super_admin: 100,
  admin: 90,
  moderator: 60,
  editor: 40,
  support: 30,
  student: 10,
};

export const ROLE_LABEL: Record<AppRole, string> = {
  super_admin: "Super admin",
  admin: "Admin",
  moderator: "Moderator",
  editor: "Editor",
  support: "Support",
  student: "Student",
};

export const ROLE_DESCRIPTION: Record<AppRole, string> = {
  super_admin: "Owns every capability. Only role that can grant admin.",
  admin: "Full operational access. Cannot elevate other users to admin.",
  moderator: "Reviews reports, flags, and community content.",
  editor: "Creates and edits learning content.",
  support: "Read-only tools for helping learners.",
  student: "Default account. No admin surface.",
};

// ---------------------------------------------------------------------------
// Capabilities
// ---------------------------------------------------------------------------
export type Capability =
  // Role administration
  | "roles.view"
  | "roles.grant_admin"        // only super_admin
  | "roles.grant_moderator"    // admin+
  | "roles.grant_editor"       // admin+
  | "roles.grant_support"      // admin+
  | "roles.revoke_admin"       // only super_admin
  | "roles.revoke_lower"       // admin+ (moderator/editor/support)
  | "roles.invite"             // admin+ (email invite)
  | "roles.audit.view"         // admin+
  // Admin surfaces
  | "admin.panel.view"         // admin+
  | "admin.content.manage"     // admin/editor
  | "admin.moderation.act"     // admin/moderator
  | "admin.support.tools";     // admin/support

const MIN_ROLE: Record<Capability, AppRole> = {
  "roles.view": "admin",
  "roles.grant_admin": "super_admin",
  "roles.grant_moderator": "admin",
  "roles.grant_editor": "admin",
  "roles.grant_support": "admin",
  "roles.revoke_admin": "super_admin",
  "roles.revoke_lower": "admin",
  "roles.invite": "admin",
  "roles.audit.view": "admin",
  "admin.panel.view": "support",
  "admin.content.manage": "editor",
  "admin.moderation.act": "moderator",
  "admin.support.tools": "support",
};

export function highestRole(roles: AppRole[]): AppRole | null {
  if (roles.length === 0) return null;
  return roles.reduce<AppRole>(
    (best, cur) => (ROLE_RANK[cur] > ROLE_RANK[best] ? cur : best),
    roles[0],
  );
}

/**
 * Pure predicate — true when the caller's roles include one whose rank is
 * >= the minimum required for the capability. Server code MUST still call
 * `requireCapability` (which throws); this function is for UI gating.
 */
export function can(roles: AppRole[], capability: Capability): boolean {
  const min = MIN_ROLE[capability];
  if (!min) return false;
  const minRank = ROLE_RANK[min];
  return roles.some((r) => ROLE_RANK[r] >= minRank);
}

export function requireCapability(
  roles: AppRole[],
  capability: Capability,
): void {
  if (!can(roles, capability)) {
    const err = new Error(
      `Forbidden: capability "${capability}" requires ${MIN_ROLE[capability]} or higher`,
    );
    (err as { status?: number }).status = 403;
    throw err;
  }
}

/** Which target roles can `actor` grant? */
export function grantableRoles(actor: AppRole[]): AppRole[] {
  const out: AppRole[] = [];
  if (can(actor, "roles.grant_admin")) out.push("admin");
  if (can(actor, "roles.grant_moderator")) out.push("moderator");
  if (can(actor, "roles.grant_editor")) out.push("editor");
  if (can(actor, "roles.grant_support")) out.push("support");
  return out;
}

/** Can `actor` revoke `role` from anybody? */
export function canRevoke(actor: AppRole[], role: AppRole): boolean {
  if (role === "super_admin") return false; // never revocable via UI
  if (role === "admin") return can(actor, "roles.revoke_admin");
  return can(actor, "roles.revoke_lower");
}
