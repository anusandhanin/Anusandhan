/**
 * Raman Quest — Daily Learning Journey.
 *
 * Derives three time-of-day steps (morning warm-up, afternoon mission,
 * evening refresh) from lightweight signals. Pure — no schema changes.
 */
import type { QuestMode } from "./composer";

export type DailyStep = {
  slot: "morning" | "afternoon" | "evening";
  label: string;
  blurb: string;
  mode: QuestMode;
  minutes: number;
  active: boolean;
};

export function deriveDailyJourney(now: Date = new Date()): DailyStep[] {
  const hour = now.getHours();
  return [
    { slot: "morning",   label: "Morning Warm-up",  blurb: "5 minutes to prime today's focus.",   mode: "quick-sprint",  minutes: 5,  active: hour < 12 },
    { slot: "afternoon", label: "Focused Mission",  blurb: "15 minutes on your priority chapter.", mode: "focused",       minutes: 15, active: hour >= 12 && hour < 18 },
    { slot: "evening",   label: "Memory Refresh",   blurb: "8 minutes to lock in retention.",      mode: "vocabulary",    minutes: 8,  active: hour >= 18 },
  ];
}
