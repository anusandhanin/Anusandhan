/**
 * Permissions (V4) — contract layer.
 *
 * Capabilities declare `permissions.entitlements` in the model. This
 * module exposes helpers so consumers ask "can this user see it?"
 * without duplicating entitlement checks.
 */

import type { Capability, Entitlement } from "../model";
import { getCapability } from "../registry/index";

export interface UserPermissions {
  entitlements: Entitlement[];
  isAdmin: boolean;
}

export function canAccess(
  capability: Capability | string,
  user: UserPermissions,
): boolean {
  const cap =
    typeof capability === "string" ? getCapability(capability) : capability;
  if (!cap) return false;
  if (cap.permissions.audience === "admin" && !user.isAdmin) return false;
  if (cap.permissions.audience === "internal") return user.isAdmin;
  if (cap.permissions.entitlements.length === 0) return true;
  return cap.permissions.entitlements.some((e) =>
    user.entitlements.includes(e),
  );
}

export function filterAccessible<T extends Capability>(
  caps: T[],
  user: UserPermissions,
): T[] {
  return caps.filter((c) => canAccess(c, user));
}
