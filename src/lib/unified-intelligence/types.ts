/**
 * Unified Intelligence — shared types.
 *
 * A thin, deterministic facade that composes existing modules
 * (RC6 graph/mastery/readiness, RC8 orchestration, learning-timeline,
 * learning-object, ask-raman memory/coach) into one mental model.
 *
 * Rules:
 *   - No new storage. Every function is a pure read/merge over
 *     signals the caller supplies from existing systems.
 *   - No duplicated math. Delegates to `computeUnifiedMastery`,
 *     `estimateReadiness`, `recommendActions`, `buildTimeline`, etc.
 *   - No schema migrations. No page redesigns. Additive only.
 */

import type { UnifiedMastery, TimelineEntry as RC6TimelineEntry } from "@/lib/rc6";
import type { RankedAction } from "@/lib/rc8";
import type { TimelineEntry as UTLEntry } from "@/lib/learning-timeline";

export type IntelligenceContext = {
  userId: string;
  now?: number; // epoch ms; defaults to Date.now()
};

// ---------- Learning Health Score ----------

export type HealthBand = "excellent" | "good" | "needs-work" | "at-risk";

export type HealthComponentKey =
  | "consistency"   // days-per-week the student showed up
  | "retention"     // spaced-repetition + revision recency
  | "revision"     // % of due revisions completed
  | "coverage"     // % of syllabus concepts touched
  | "quiz"         // quiz accuracy blend
  | "reading"      // reading coverage / time
  | "practice"     // PYQ / practice volume
  | "mocks"        // mock accuracy
  | "flashcards";  // flashcard recall

export interface HealthComponent {
  key: HealthComponentKey;
  label: string;
  value: number;        // 0..100
  weight: number;       // 0..1
  contribution: number; // weight * value
  hint: string;
}

export interface LearningHealthScore {
  score: number;              // 0..100
  band: HealthBand;
  headline: string;
  components: HealthComponent[];
  updatedAt: string;
}

// ---------- Daily AI Coach ----------

export interface DailyCoachCard {
  greeting: string;
  priorities: string[];                 // 1..3 actionable bullets
  weakConcepts: Array<{ id: string; title: string }>;
  upcomingRevisions: number;
  studyEstimateMin: number;             // suggested minutes today
  schedule: Array<{ label: string; minutes: number; href?: string }>;
  missed: string[];                     // yesterday's misses
  celebrations: string[];               // wins to celebrate
  updatedAt: string;
}

// ---------- Smart Notifications ----------

export type SmartNotificationKind =
  | "stale-topic"         // haven't revised in N days
  | "strong-subject"      // celebrate momentum
  | "almost-complete"     // near-finish a chapter
  | "missing-prerequisite"
  | "streak-risk"
  | "mock-pending-review";

export interface SmartNotification {
  id: string;
  kind: SmartNotificationKind;
  title: string;
  body: string;
  href?: string;
  priority: number; // 0..1
  createdAt: string;
}

// ---------- Study Journey ----------

export type JourneyStage =
  | "not-started" | "learning" | "practicing"
  | "revising" | "mastered";

export interface JourneyNode {
  conceptId: string;
  title: string;
  stage: JourneyStage;
  mastery: number;      // 0..100
  lastTouchedAt?: string;
  nextAction?: RankedAction;
}

export interface StudyJourney {
  nodes: JourneyNode[];
  summary: { mastered: number; total: number; percent: number };
}

// ---------- Weekly Reflection ----------

export interface WeeklyReflection {
  weekOf: string;   // ISO date (Monday)
  learned: string[];
  revised: string[];
  forgot: string[];
  improved: string[];
  needsRevisit: string[];
  studyMinutes: number;
  momentum: "rising" | "steady" | "declining";
  strongestChapter?: string;
  weakestChapter?: string;
}

// ---------- Aggregator inputs ----------

export interface IntelligenceInputs {
  ctx: IntelligenceContext;
  masteries: UnifiedMastery[];                 // computed via RC6
  timeline: RC6TimelineEntry[] | UTLEntry[];   // either shape is fine
  rankedActions?: RankedAction[];              // from RC8
  syllabusConceptCount?: number;               // for coverage
  dueRevisionCount?: number;
  streakDays?: number;
  studyMinutesToday?: number;
  studyMinutesWeek?: number;
  studyDaysThisWeek?: number;                  // 0..7
  pendingMockReviewId?: string | null;
  weakConceptIds?: string[];
}

// ---------- Reader-friendly re-exports ----------
export type { UnifiedMastery, RankedAction };
export type UnifiedTimelineEntry = {
  id: string;
  at: string;         // ISO
  kind: string;
  title: string;
  detail?: string;
  href?: string;
  conceptIds?: string[];
  source: "rc6" | "utl";
};
