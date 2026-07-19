/**
 * Learning DNA — infer a study profile from LearningHubData.
 */
import type { LearningHubData } from "@/lib/learning-engine.functions";

export type LearnerArchetype =
  | "visual"
  | "reading"
  | "practice"
  | "revision"
  | "explorer";

export interface LearningDna {
  archetype: LearnerArchetype;
  archetypeLabel: string;
  archetypeReason: string;
  /** 0-100 */
  revisionConsistency: number;
  /** minutes */
  averageSessionMinutes: number;
  /** e.g. "Evenings (6–9 PM)" */
  preferredStudyTime: string;
  /** 0-100 */
  peakProductivity: number;
  /** e.g. "Wednesday" */
  peakProductivityHint: string;
  mostActiveDay: string;
  /** ordered breakdown for radial chart */
  mix: Array<{ label: string; value: number; tone: string }>;
}

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function bucketForHour(h: number): string {
  if (h < 5) return "Late nights (12–5 AM)";
  if (h < 11) return "Mornings (5–11 AM)";
  if (h < 16) return "Afternoons (11 AM–4 PM)";
  if (h < 21) return "Evenings (4–9 PM)";
  return "Nights (9 PM–12 AM)";
}

export function computeLearningDna(data: LearningHubData): LearningDna {
  const events = data.recent;
  const total = Math.max(1, events.length);

  // Source mix -> archetype
  const bySource = new Map<string, number>();
  for (const e of events) {
    const key = (e.source ?? "other").toLowerCase();
    bySource.set(key, (bySource.get(key) ?? 0) + 1);
  }
  const share = (k: string) => (bySource.get(k) ?? 0) / total;

  const mix = [
    { label: "Practice", value: Math.round((share("mock") + share("quiz") + share("pyq")) * 100), tone: "bg-primary" },
    { label: "Notes", value: Math.round((share("notes") + share("pdf") + share("reader")) * 100), tone: "bg-blue-500" },
    { label: "Flashcards", value: Math.round(share("flashcards") * 100), tone: "bg-purple-500" },
    { label: "Mind maps", value: Math.round((share("mindmap") + share("infographic")) * 100), tone: "bg-emerald-500" },
    { label: "Ask Raman", value: Math.round(share("raman") * 100), tone: "bg-amber-500" },
  ];

  const top = [...mix].sort((a, b) => b.value - a.value)[0]!;
  let archetype: LearnerArchetype = "explorer";
  let archetypeLabel = "Curious explorer";
  let archetypeReason = "You mix formats — a well-rounded start.";
  if (top.label === "Practice") {
    archetype = "practice";
    archetypeLabel = "Practice-focused learner";
    archetypeReason = `${top.value}% of your activity is questions and mocks.`;
  } else if (top.label === "Notes") {
    archetype = "reading";
    archetypeLabel = "Reading learner";
    archetypeReason = `You spend most of your sessions reading and note-making.`;
  } else if (top.label === "Flashcards") {
    archetype = "revision";
    archetypeLabel = "Revision loyalist";
    archetypeReason = "You lean on spaced repetition to lock things in.";
  } else if (top.label === "Mind maps") {
    archetype = "visual";
    archetypeLabel = "Visual learner";
    archetypeReason = "Mind maps and infographics are your fastest path in.";
  }

  // Revision consistency — % of last 14 days with a revision-y event
  const dayHits = new Set<string>();
  const revDayHits = new Set<string>();
  const hourCounts = new Array<number>(24).fill(0);
  const dayCounts = new Array<number>(7).fill(0);
  const now = Date.now();
  const DAY = 86_400_000;
  for (const e of events) {
    const d = new Date(e.occurred_at);
    const key = d.toISOString().slice(0, 10);
    dayHits.add(key);
    hourCounts[d.getHours()]!++;
    dayCounts[d.getDay()]!++;
    if (e.source && ["flashcards", "notes", "pdf", "reader"].includes(e.source.toLowerCase())) {
      revDayHits.add(key);
    }
    // ignore events older than 14 days for consistency window
    if (now - d.getTime() > 14 * DAY) continue;
  }
  const revisionConsistency = Math.min(100, Math.round((revDayHits.size / 14) * 100));

  // Average session minutes — from duration on questionEvents
  const durations = events
    .map((e) => e.duration_seconds || 0)
    .filter((d) => d > 0 && d < 3600);
  const averageSessionMinutes = durations.length
    ? Math.max(1, Math.round(durations.reduce((a, b) => a + b, 0) / durations.length / 60))
    : Math.max(1, Math.round(data.time.avg_seconds ? data.time.avg_seconds / 60 : 8));

  // Preferred study time
  const peakHour = hourCounts.indexOf(Math.max(...hourCounts));
  const preferredStudyTime = bucketForHour(peakHour);
  const peakHourShare = Math.round(((hourCounts[peakHour] ?? 0) / total) * 100);
  const peakProductivity = Math.min(100, peakHourShare * 3 + 40);

  const mostActiveIdx = dayCounts.indexOf(Math.max(...dayCounts));
  const mostActiveDay = DAYS[mostActiveIdx] ?? "Wednesday";

  return {
    archetype,
    archetypeLabel,
    archetypeReason,
    revisionConsistency,
    averageSessionMinutes,
    preferredStudyTime,
    peakProductivity,
    peakProductivityHint: `Peaks around ${peakHour}:00`,
    mostActiveDay,
    mix,
  };
}
