/**
 * Progressive Disclosure — experience tier resolver (RC1 Experience).
 *
 * The interface grows with the learner. Components query the current
 * tier via `getExperienceTier()` / `useExperienceTier()` and hide
 * advanced surfaces (analytics depth, knowledge graph, mock studio
 * tools, memory) until the learner is ready.
 *
 * Tiers advance automatically based on lifetime session count / days
 * active / distinct modules used. Nothing overrides an existing UI —
 * modules opt in by wrapping advanced sections in
 * `if (canShow("analytics-depth")) { ... }`.
 */

import { useEffect, useState } from "react";

export type ExperienceTier = "novice" | "regular" | "advanced" | "power";

export interface ExperienceSignals {
  session_count?: number;
  days_active?: number;
  distinct_modules_used?: number;
  opted_in_power_mode?: boolean;
}

const LS_KEY = "anusandhan.experience.signals.v1";

function readSignals(): ExperienceSignals {
  if (typeof window === "undefined") return {};
  try { return JSON.parse(window.localStorage.getItem(LS_KEY) ?? "{}"); }
  catch { return {}; }
}
function writeSignals(s: ExperienceSignals) {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(LS_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}

const listeners = new Set<() => void>();
function notify() { for (const fn of listeners) { try { fn(); } catch { /* ignore */ } } }

export function recordExperienceSignal(patch: Partial<ExperienceSignals>): void {
  const cur = readSignals();
  const next: ExperienceSignals = { ...cur, ...patch };
  writeSignals(next); notify();
}

export function resolveExperienceTier(s: ExperienceSignals = readSignals()): ExperienceTier {
  if (s.opted_in_power_mode) return "power";
  const sessions = s.session_count ?? 0;
  const days = s.days_active ?? 0;
  const mods = s.distinct_modules_used ?? 0;
  if (sessions >= 40 && days >= 21 && mods >= 5) return "power";
  if (sessions >= 15 && days >= 7  && mods >= 3) return "advanced";
  if (sessions >= 4                             ) return "regular";
  return "novice";
}

export function getExperienceTier(): ExperienceTier { return resolveExperienceTier(); }

/** Capabilities gated per tier. Modules query these instead of tiers directly. */
const CAPABILITY_MIN_TIER: Record<string, ExperienceTier> = {
  "continue-learning":  "novice",
  "todays-mission":     "novice",
  "recent-activity":    "novice",
  "universal-search":   "novice",
  "analytics-depth":    "regular",
  "mock-advanced":      "advanced",
  "knowledge-graph":    "advanced",
  "learning-memory":    "advanced",
  "power-shortcuts":    "power",
  "workflow-authoring": "power",
};

const TIER_ORDER: ExperienceTier[] = ["novice", "regular", "advanced", "power"];

export function canShow(capability: keyof typeof CAPABILITY_MIN_TIER | string): boolean {
  const need = CAPABILITY_MIN_TIER[capability];
  if (!need) return true;
  const cur = getExperienceTier();
  return TIER_ORDER.indexOf(cur) >= TIER_ORDER.indexOf(need);
}

export function useExperienceTier(): ExperienceTier {
  const [tier, setTier] = useState<ExperienceTier>(() => getExperienceTier());
  useEffect(() => {
    const fn = () => setTier(getExperienceTier());
    listeners.add(fn);
    return () => { listeners.delete(fn); };
  }, []);
  return tier;
}
