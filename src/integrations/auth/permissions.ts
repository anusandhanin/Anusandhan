/**
 * Authorization helpers (Prompt 21.6).
 *
 * Reusable checks that throw `AuthError` when denied. Keep helpers pure —
 * ownership predicates are supplied by callers.
 */

import type { AuthUser, Permission, Role } from "./types";
import { AuthError } from "./types";
import { effectivePermissions, isAtLeast } from "./roles";

export function requireAuth(user: AuthUser | null | undefined): asserts user is AuthUser {
  if (!user) throw new AuthError("unauthenticated");
}

export function hasRole(user: AuthUser | null | undefined, role: Role): boolean {
  if (!user) return false;
  return user.roles.some((r) => isAtLeast(r, role));
}

export function requireRole(user: AuthUser | null | undefined, role: Role): void {
  requireAuth(user);
  if (!hasRole(user, role)) throw new AuthError("forbidden", `role ${role} required`);
}

export function hasPermission(user: AuthUser | null | undefined, permission: Permission): boolean {
  if (!user) return false;
  if (user.permissions.includes(permission)) return true;
  return effectivePermissions(user.roles).has(permission);
}

export function requirePermission(user: AuthUser | null | undefined, permission: Permission): void {
  requireAuth(user);
  if (!hasPermission(user, permission)) throw new AuthError("forbidden", `permission ${permission} required`);
}

export function requireOwnership(user: AuthUser | null | undefined, ownerId: string): void {
  requireAuth(user);
  if (user.id !== ownerId && !hasRole(user, "administrator")) {
    throw new AuthError("ownership_denied");
  }
}

export interface AccessTarget {
  ownerId?: string;
  requiredPermission?: Permission;
  requiredRole?: Role;
}

export function canAccess(user: AuthUser | null | undefined, target: AccessTarget): boolean {
  if (!user) return false;
  if (target.ownerId && (user.id === target.ownerId || hasRole(user, "administrator"))) return true;
  if (target.requiredPermission && hasPermission(user, target.requiredPermission)) return true;
  if (target.requiredRole && hasRole(user, target.requiredRole)) return true;
  return false;
}

export function canEdit(user: AuthUser | null | undefined, target: AccessTarget): boolean {
  return canAccess(user, { ...target, requiredPermission: target.requiredPermission ?? "profile.write" });
}

export function canDelete(user: AuthUser | null | undefined, target: AccessTarget): boolean {
  return canAccess(user, { ...target, requiredPermission: target.requiredPermission ?? "storage.delete" });
}
