/**
 * Multi-Horizon Planning — the same intelligence, projected across
 * different time windows. Consumers pick the horizon that matches their
 * surface (Home = "today", Notification = "next5m", Planner = "week").
 */

export type LearningHorizon =
  | "next5m" | "next30m" | "today" | "tomorrow" | "week" | "untilExam";

export interface HorizonBudget {
  minMinutes: number;
  maxMinutes: number;
  preferSingleAction: boolean;
  preferComposition: boolean;
}

export function budgetFor(
  horizon: LearningHorizon,
  daysToExam?: number,
): HorizonBudget {
  switch (horizon) {
    case "next5m":
      return { minMinutes: 2,  maxMinutes: 8,   preferSingleAction: true,  preferComposition: false };
    case "next30m":
      return { minMinutes: 15, maxMinutes: 35,  preferSingleAction: false, preferComposition: true };
    case "today":
      return { minMinutes: 40, maxMinutes: 120, preferSingleAction: false, preferComposition: true };
    case "tomorrow":
      return { minMinutes: 40, maxMinutes: 120, preferSingleAction: false, preferComposition: true };
    case "week":
      return { minMinutes: 180, maxMinutes: 600, preferSingleAction: false, preferComposition: true };
    case "untilExam": {
      const days = typeof daysToExam === "number" ? Math.max(1, daysToExam) : 14;
      return {
        minMinutes: 60 * days,
        maxMinutes: 180 * days,
        preferSingleAction: false,
        preferComposition: true,
      };
    }
  }
}
