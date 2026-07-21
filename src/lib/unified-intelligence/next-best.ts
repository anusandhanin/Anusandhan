/**
 * Next Best Action — thin wrapper over RC8's ranked actions so every
 * page uses the same recommendation vocabulary. Never invent local
 * ranking logic; call this instead.
 */
import { recommendActions, nextAction } from "@/lib/rc8";
import type { OrchestrationSignals, RankedAction, Surface } from "@/lib/rc8";

export function nextBestAction(signals: OrchestrationSignals, surface: Surface = "home"): RankedAction {
  return nextAction(signals, surface);
}

export function nextBestActions(signals: OrchestrationSignals, limit = 3): RankedAction[] {
  return recommendActions(signals).slice(0, limit);
}
