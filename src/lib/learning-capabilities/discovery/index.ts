/**
 * Discovery Engine (V4) — contract layer.
 *
 * Answers, from one source of truth:
 *   • What should appear on Home?
 *   • What should Raman recommend?
 *   • What should Search return?
 *   • What appears after completing an activity?
 *   • What belongs in Continue Learning?
 *
 * Every capability plugs in via a `DiscoveryProvider`. Consumers call
 * the resolver functions; they never reason about routes.
 */

import type { Capability } from "../model";
import { listCapabilities } from "../registry/index";

export interface DiscoveryContext {
  userId: string;
  currentSurface?: "home" | "classroom" | "exam-hub" | "raman" | "profile";
  lastCapabilityId?: string;
  lastArtifactId?: string;
  timeOfDay?: "morning" | "afternoon" | "evening" | "night";
}

export interface DiscoverySuggestion {
  capabilityId: string;
  headline: string;
  reason: string;
  priority: number; // higher wins
  payload?: Record<string, unknown>;
}

export interface DiscoveryProvider {
  capabilityId: string;
  /** Contributions to Home hero / recommended shelves. */
  home?: (ctx: DiscoveryContext) => DiscoverySuggestion[] | Promise<DiscoverySuggestion[]>;
  /** Contributions to Continue Learning. */
  continueLearning?: (ctx: DiscoveryContext) => DiscoverySuggestion[] | Promise<DiscoverySuggestion[]>;
  /** What Raman should propose when the user finishes an activity. */
  afterCompletion?: (ctx: DiscoveryContext) => DiscoverySuggestion[] | Promise<DiscoverySuggestion[]>;
}

const PROVIDERS = new Map<string, DiscoveryProvider>();

export function registerDiscoveryProvider(p: DiscoveryProvider): void {
  PROVIDERS.set(p.capabilityId, p);
}

async function collect(
  kind: "home" | "continueLearning" | "afterCompletion",
  ctx: DiscoveryContext,
): Promise<DiscoverySuggestion[]> {
  const out: DiscoverySuggestion[] = [];
  for (const cap of listCapabilities()) {
    const p = PROVIDERS.get(cap.id);
    const fn = p?.[kind];
    if (!fn) continue;
    const res = await fn(ctx);
    out.push(...res);
  }
  return out.sort((a, b) => b.priority - a.priority);
}

export const discoverHome = (ctx: DiscoveryContext) => collect("home", ctx);
export const discoverContinueLearning = (ctx: DiscoveryContext) =>
  collect("continueLearning", ctx);
export const discoverAfterCompletion = (ctx: DiscoveryContext) =>
  collect("afterCompletion", ctx);

export function listDiscoverableCapabilities(): Capability[] {
  return listCapabilities().filter((c) => c.supportsRecommendations);
}

export function __resetDiscovery(): void {
  PROVIDERS.clear();
}
