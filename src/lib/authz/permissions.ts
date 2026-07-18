/**
 * Centralized permission matrix + capability groups.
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
 * All checks are ALSO defended in the database via RLS and SECURITY DEFINER
 * functions. This module is the CLIENT/SERVER shared contract that keeps
 * authorization decisions consistent, and the source of truth for which
 * capabilities belong to which group in the admin UI.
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
// Capabilities — organized into logical groups.
// Adding a capability requires touching THREE places: the union type, MIN_ROLE,
// and CAPABILITY_GROUPS. Do not add capability checks inline in features.
// ---------------------------------------------------------------------------
export type Capability =
  // Users
  | "users.view"
  | "users.edit"
  | "users.delete"
  // Roles
  | "roles.view"
  | "roles.grant_admin"        // only super_admin
  | "roles.grant_moderator"    // admin+
  | "roles.grant_editor"       // admin+
  | "roles.grant_support"      // admin+
  | "roles.revoke_admin"       // only super_admin
  | "roles.revoke_lower"       // admin+ (moderator/editor/support)
  | "roles.invite"             // admin+ (email invite)
  | "roles.bulk"               // admin+ bulk grant/revoke
  | "roles.audit.view"         // admin+
  | "roles.audit.export"       // admin+
  | "roles.audit.verify"       // admin+ (hash chain)
  // Content
  | "content.publish"          // editor+
  | "content.review"           // editor+
  | "content.delete"           // admin+
  // AI
  | "ai.prompts"               // admin+
  | "ai.models"                // admin+
  | "ai.health"                // admin+ / support view
  // Exams
  | "exams.publish"            // admin+
  | "exams.review"             // editor+
  // Analytics
  | "analytics.view"           // support+
  // Payments
  | "billing.manage"           // admin+
  // System
  | "system.settings"          // super_admin
  | "system.feature_flags"     // admin+ read, super_admin write
  | "system.feature_flags.write"
  | "system.impersonate"       // super_admin
  | "system.security.view"     // admin+
  // Admin surfaces (backwards-compatible aliases)
  | "admin.panel.view"
  | "admin.content.manage"
  | "admin.moderation.act"
  | "admin.support.tools";

const MIN_ROLE: Record<Capability, AppRole> = {
  // Users
  "users.view": "support",
  "users.edit": "admin",
  "users.delete": "super_admin",
  // Roles
  "roles.view": "admin",
  "roles.grant_admin": "super_admin",
  "roles.grant_moderator": "admin",
  "roles.grant_editor": "admin",
  "roles.grant_support": "admin",
  "roles.revoke_admin": "super_admin",
  "roles.revoke_lower": "admin",
  "roles.invite": "admin",
  "roles.bulk": "admin",
  "roles.audit.view": "admin",
  "roles.audit.export": "admin",
  "roles.audit.verify": "admin",
  // Content
  "content.publish": "editor",
  "content.review": "editor",
  "content.delete": "admin",
  // AI
  "ai.prompts": "admin",
  "ai.models": "admin",
  "ai.health": "support",
  // Exams
  "exams.publish": "admin",
  "exams.review": "editor",
  // Analytics
  "analytics.view": "support",
  // Payments
  "billing.manage": "admin",
  // System
  "system.settings": "super_admin",
  "system.feature_flags": "admin",
  "system.feature_flags.write": "super_admin",
  "system.impersonate": "super_admin",
  "system.security.view": "admin",
  // Admin surfaces
  "admin.panel.view": "support",
  "admin.content.manage": "editor",
  "admin.moderation.act": "moderator",
  "admin.support.tools": "support",
};

export interface CapabilityGroup {
  id: string;
  label: string;
  capabilities: Capability[];
}

/** Logical groups used by the admin UI. Purely organizational. */
export const CAPABILITY_GROUPS: CapabilityGroup[] = [
  { id: "users", label: "Users",
    capabilities: ["users.view","users.edit","users.delete"] },
  { id: "roles", label: "Roles",
    capabilities: [
      "roles.view","roles.grant_admin","roles.grant_moderator","roles.grant_editor",
      "roles.grant_support","roles.revoke_admin","roles.revoke_lower","roles.invite",
      "roles.bulk","roles.audit.view","roles.audit.export","roles.audit.verify",
    ] },
  { id: "content", label: "Content",
    capabilities: ["content.publish","content.review","content.delete"] },
  { id: "ai", label: "AI",
    capabilities: ["ai.prompts","ai.models","ai.health"] },
  { id: "exams", label: "Exams",
    capabilities: ["exams.publish","exams.review"] },
  { id: "analytics", label: "Analytics",
    capabilities: ["analytics.view"] },
  { id: "billing", label: "Payments",
    capabilities: ["billing.manage"] },
  { id: "system", label: "System",
    capabilities: [
      "system.settings","system.feature_flags","system.feature_flags.write",
      "system.impersonate","system.security.view",
    ] },
];

/** Flat list of every capability (derived from CAPABILITY_GROUPS + admin.* aliases). */
export const ALL_CAPABILITIES: Capability[] = Object.keys(MIN_ROLE) as Capability[];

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
    (err as { status?: number; capability?: Capability }).status = 403;
    (err as { status?: number; capability?: Capability }).capability = capability;
    throw err;
  }
}

export function minRoleFor(capability: Capability): AppRole {
  return MIN_ROLE[capability];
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

// ---------------------------------------------------------------------------
// Request-lifetime cache — makes repeated `can()` calls O(1) for a role set.
// A single Ctx object per server-fn call caches the derived capability set.
// ---------------------------------------------------------------------------
export interface CapabilityCache {
  roles: AppRole[];
  set: Set<Capability>;
}

export function buildCapabilityCache(roles: AppRole[]): CapabilityCache {
  const set = new Set<Capability>();
  for (const c of ALL_CAPABILITIES) if (can(roles, c)) set.add(c);
  return { roles, set };
}

export function cachedCan(cache: CapabilityCache, capability: Capability): boolean {
  return cache.set.has(capability);
}
