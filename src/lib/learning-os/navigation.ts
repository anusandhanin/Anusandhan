/**
 * Navigation Runtime — declarative capability navigation.
 *
 * Every capability declares its owner, launch surfaces, context
 * actions, after-completion suggestions, search & continue-learning
 * behaviours through its manifest. This module reads those manifests
 * so surfaces (Home, Classroom, Exam Hub, Raman, Profile) can render
 * navigation without manual wiring.
 *
 * Consumers should never hand-map capability → route. Instead:
 *
 *   const targets = navigation.entryPoints("home");
 *   for (const t of targets) runtime.launch({ capability: t.id });
 */

import { runtime } from "./runtime";
import type {
  CapabilityId,
  LaunchSurface,
  OwnerSurface,
  RegisteredCapability,
} from "./types";

export interface NavigationEntry {
  id: CapabilityId;
  name: string;
  description: string;
  ownerSurface: OwnerSurface;
  launchSurfaces: LaunchSurface[];
}

function toEntry(cap: RegisteredCapability): NavigationEntry {
  return {
    id: cap.declaration.id,
    name: cap.declaration.name,
    description: cap.declaration.description,
    ownerSurface: cap.declaration.ownerSurface,
    launchSurfaces: cap.declaration.launchSurfaces,
  };
}

export const navigation = {
  ownedBy(surface: OwnerSurface): NavigationEntry[] {
    return runtime.listEnabled()
      .filter((c) => c.declaration.ownerSurface === surface)
      .map(toEntry);
  },

  entryPoints(surface: LaunchSurface): NavigationEntry[] {
    return runtime.listEnabled()
      .filter((c) => c.declaration.launchSurfaces.includes(surface))
      .map(toEntry);
  },

  contextActions(fromCapability: CapabilityId): NavigationEntry[] {
    // Any capability declaring the source capability as a prerequisite
    // is a natural next step.
    return runtime.listEnabled()
      .filter((c) => c.declaration.signals.prerequisites.includes(fromCapability))
      .map(toEntry);
  },
};
