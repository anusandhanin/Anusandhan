/**
 * Role catalog (Prompt 21.6).
 *
 * Roles are extensible — register new ones via `registerRole`. Rank ordering
 * lets callers ask "is this role at least X?" without hardcoding a switch.
 */

import type { Role } from "./types";

export interface RoleDefinition {
  id: Role;
  label: string;
  rank: number;
  inheritsFrom?: Role[];
  defaultPermissions: string[];
}

const registry = new Map<Role, RoleDefinition>();

export function registerRole(def: RoleDefinition): void {
  registry.set(def.id, def);
}

export function getRole(id: Role): RoleDefinition | undefined {
  return registry.get(id);
}

export function listRoles(): RoleDefinition[] {
  return [...registry.values()].sort((a, b) => a.rank - b.rank);
}

export function roleRank(id: Role): number {
  return registry.get(id)?.rank ?? 0;
}

export function isAtLeast(role: Role, minimum: Role): boolean {
  return roleRank(role) >= roleRank(minimum);
}

export function effectivePermissions(roles: Role[]): Set<string> {
  const out = new Set<string>();
  const visit = (id: Role) => {
    const def = registry.get(id);
    if (!def) return;
    for (const p of def.defaultPermissions) out.add(p);
    for (const parent of def.inheritsFrom ?? []) visit(parent);
  };
  for (const r of roles) visit(r);
  return out;
}

// ---- Built-in roles ----
registerRole({ id: "student", label: "Student", rank: 10, defaultPermissions: ["profile.read", "profile.write", "storage.read", "storage.write"] });
registerRole({ id: "premium_student", label: "Premium Student", rank: 20, inheritsFrom: ["student"], defaultPermissions: [] });
registerRole({ id: "teacher", label: "Teacher", rank: 30, inheritsFrom: ["premium_student"], defaultPermissions: [] });
registerRole({ id: "institution", label: "Institution", rank: 40, inheritsFrom: ["teacher"], defaultPermissions: [] });
registerRole({ id: "moderator", label: "Moderator", rank: 50, inheritsFrom: ["teacher"], defaultPermissions: ["storage.delete"] });
registerRole({ id: "administrator", label: "Administrator", rank: 90, inheritsFrom: ["moderator"], defaultPermissions: ["admin.observability", "admin.storage", "admin.auth"] });
registerRole({ id: "super_admin", label: "Super Admin", rank: 100, inheritsFrom: ["administrator"], defaultPermissions: [] });
