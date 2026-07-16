/**
 * RC3 Personal Coach — daily / weekly / monthly coaching notes.
 * Consumes RC2 Learning Health + effectiveness metrics; produces
 * short, human, evidence-anchored messages.
 */

import { computeLearningHealth } from "@/lib/rc2/learning-intelligence-facade";
import { learnerFriendlyMetrics } from "@/lib/rc2/effectiveness-metrics";
import { predictExamReadiness } from "@/lib/rc2/prediction";

export type CoachCadence = "daily" | "weekly" | "monthly";

export interface CoachNote {
  cadence: CoachCadence;
  tone: "celebrate" | "encourage" | "steady" | "caution";
  message: string;
  rationale: string[];
}

export function coachFor(userId: string, cadence: CoachCadence): CoachNote {
  const h = computeLearningHealth(userId);
  const m = learnerFriendlyMetrics(userId);
  const readiness = predictExamReadiness(userId);

  const rationale: string[] = [
    `Readiness ${(readiness.value * 100).toFixed(0)}% (±${(((readiness.upper ?? 0) - (readiness.lower ?? 0)) * 50).toFixed(0)}%)`,
    `Retention ${(h.retention * 100).toFixed(0)}%, focus ${(h.focus * 100).toFixed(0)}%`,
  ];

  if (cadence === "daily") {
    if (h.focus < 0.4) {
      return { cadence, tone: "caution", rationale,
        message: "Focus dipped today — try a short break, then a 20-minute revision block." };
    }
    if (m.accuracyTrend > 0.1) {
      return { cadence, tone: "celebrate", rationale,
        message: "Accuracy is climbing. Reinforce today's wins with a quick recall session." };
    }
    return { cadence, tone: "steady", rationale,
      message: "You're on pace. Follow today's adaptive plan and check in tomorrow." };
  }

  if (cadence === "weekly") {
    if (h.consistency < 0.4) {
      return { cadence, tone: "encourage", rationale,
        message: "Consistency slipped this week. Two short sessions beat one long one — aim for 30 minutes daily." };
    }
    return { cadence, tone: "celebrate", rationale,
      message: "Good rhythm this week. Time to challenge yourself with a sectional mock." };
  }

  // monthly
  if (readiness.value < 0.5) {
    return { cadence, tone: "caution", rationale,
      message: "Readiness is trailing. Prioritize weak-chapter mastery over new content this month." };
  }
  return { cadence, tone: "celebrate", rationale,
    message: "Preparation is trending strongly. Lock in gains with weekly full-length mocks." };
}
