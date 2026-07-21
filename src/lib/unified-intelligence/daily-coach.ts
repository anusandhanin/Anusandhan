/**
 * Daily AI Coach card — one compact briefing per morning.
 *
 * Composes: RC6 mastery (weak concepts), RC8 recommendations
 * (priorities), timeline (celebrations & misses), streak signal.
 * No prompts to LLMs here — deterministic copy assembly.
 */
import { recommendActions } from "@/lib/rc8";
import type { OrchestrationSignals } from "@/lib/rc8";
import type { DailyCoachCard, IntelligenceInputs } from "./types";

function timeGreeting(now: number): string {
  const h = new Date(now).getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export function buildDailyCoach(
  inputs: IntelligenceInputs,
  signals: OrchestrationSignals,
): DailyCoachCard {
  const now = inputs.ctx.now ?? Date.now();
  const actions = recommendActions(signals).slice(0, 3);
  const priorities = actions.map((a) => a.label);

  const weakConcepts = inputs.masteries
    .filter((m) => m.score < 55)
    .sort((a, b) => a.score - b.score)
    .slice(0, 3)
    .map((m) => ({ id: m.conceptId, title: m.conceptId }));

  // Study estimate: default 45 min, scale with streak & due revisions.
  const base = 45;
  const dueBoost = Math.min(30, (inputs.dueRevisionCount ?? 0) * 3);
  const streakBoost = (inputs.streakDays ?? 0) > 5 ? 15 : 0;
  const studyEstimateMin = base + dueBoost + streakBoost;

  const schedule: DailyCoachCard["schedule"] = [];
  if (actions[0]) schedule.push({ label: actions[0].label, minutes: 20, href: actions[0].href });
  if ((inputs.dueRevisionCount ?? 0) > 0) {
    schedule.push({ label: `Revise ${inputs.dueRevisionCount} concept${inputs.dueRevisionCount === 1 ? "" : "s"}`, minutes: 15, href: "/revision" });
  }
  if (weakConcepts[0]) {
    schedule.push({ label: `Strengthen ${weakConcepts[0].title}`, minutes: 15 });
  }
  if (actions[1]) schedule.push({ label: actions[1].label, minutes: 15, href: actions[1].href });

  const missed: string[] = [];
  if ((inputs.studyMinutesToday ?? 0) === 0 && new Date(now).getHours() > 18) {
    missed.push("No study session logged today yet.");
  }

  const celebrations: string[] = [];
  if ((inputs.streakDays ?? 0) >= 3) celebrations.push(`${inputs.streakDays}-day streak — keep it alive.`);
  const risers = inputs.masteries.filter((m) => m.score >= 75).slice(0, 1);
  if (risers[0]) celebrations.push(`Strong grip on ${risers[0].conceptId}.`);

  return {
    greeting: `${timeGreeting(now)} — here's your plan.`,
    priorities,
    weakConcepts,
    upcomingRevisions: inputs.dueRevisionCount ?? 0,
    studyEstimateMin,
    schedule,
    missed,
    celebrations,
    updatedAt: new Date(now).toISOString(),
  };
}
