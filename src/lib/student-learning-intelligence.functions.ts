// Slice 7 — Student Learning Intelligence Engine (SLIE).
//
// Canonical adaptive-personalization facade. Does NOT introduce a parallel
// personalization system: it composes the already-shipped Student
// Intelligence Layer (SIL) + ExamContext + learning-event history into a
// single snapshot every surface (Daily Mission, Raman, Revision Planner,
// Mocks, Classroom, Dashboard, Notifications) can consume.
//
// Every derived signal here — mastery, forgetting probability, ability θ,
// consistency, readiness explanation, next-action recommendations — is
// computed from tables/RPCs that already exist. No new schema, no
// duplicated analytics. Extend this file when new signals are needed
// instead of adding parallel state elsewhere.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  getStudentIntelligence,
  type StudentIntelligence,
  type RevisionItem,
} from "@/lib/student-intelligence.functions";

// ─── Types ──────────────────────────────────────────────────────────────────

export type MasteryBand = "weak" | "progressing" | "mastered";
export type DifficultyBand = "easy" | "medium" | "hard";

export interface KnowledgeNode {
  concept_id: string;
  title: string;
  subject: string | null;
  chapter: string | null;
  mastery: number; // 0..1
  confidence: number; // 0..1
  band: MasteryBand;
  last_practiced_at: string | null;
  days_since_practice: number | null;
  revision_count: number;
  forgetting_probability: number; // 0..1 — higher = more likely forgotten
  retention_score: number; // 0..1 — 1 = fresh
  next_review_at: string | null;
  memory_stability_days: number;
  revision_urgency: "overdue" | "today" | "tomorrow" | "later";
}

export interface AdaptiveDifficulty {
  ability_theta: number; // -3..+3 (Rasch-style)
  suggested_band: DifficultyBand;
  ai_explanation_depth: "concise" | "standard" | "deep";
  quiz_difficulty: DifficultyBand;
  mock_difficulty: DifficultyBand;
  practice_difficulty: DifficultyBand;
  flashcard_new_per_day: number;
}

export interface DailyLearningModel {
  streak_current: number;
  streak_longest: number;
  today_minutes: number;
  weekly_minutes: number;
  consistency_score: number; // 0..1
  learning_momentum: "gaining" | "steady" | "slipping";
  burnout_risk: "low" | "medium" | "high";
  missed_goals_last_7d: number;
  avg_focus_minutes: number;
}

export interface ReadinessBreakdown {
  score: number; // 0..100
  delta_7d: number;
  drivers: { label: string; contribution: number; direction: "up" | "down" | "flat" }[];
  narrative: string;
}

export interface AdaptiveRecommendation {
  id: string;
  kind:
    | "revise_topic"
    | "practice_pyq"
    | "take_mock"
    | "review_flashcards"
    | "study_chapter"
    | "watch_lecture"
    | "read_notes"
    | "ai_conversation"
    | "current_affairs"
    | "notification";
  title: string;
  reason: string;
  priority: 1 | 2 | 3 | 4 | 5;
  expected_impact: number; // 0..1
  concept_id?: string;
  meta?: Record<string, string | number | boolean | null>;
}

export interface StudentLearningIntelligence {
  generated_at: string;
  exam_slug: string | null;
  knowledge_graph: {
    nodes: KnowledgeNode[];
    weak: KnowledgeNode[];
    strong: KnowledgeNode[];
    due_for_review: KnowledgeNode[];
    coverage: { mastered: number; progressing: number; weak: number; total: number };
  };
  adaptive: AdaptiveDifficulty;
  daily: DailyLearningModel;
  readiness: ReadinessBreakdown;
  recommendations: AdaptiveRecommendation[];
  meta: { schema_version: 1; source: "student-learning-intelligence" };
}

// ─── Derivations (pure functions — deterministic, testable) ────────────────

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/** Ebbinghaus-style retention: R = exp(-t / stability). */
function retention(daysSince: number, stability: number): number {
  if (!Number.isFinite(daysSince) || daysSince <= 0) return 1;
  const s = Math.max(0.5, stability);
  return clamp01(Math.exp(-daysSince / s));
}

/** Memory stability grows with mastery and revision count. */
function memoryStability(mastery: number, revisionCount: number): number {
  return 2 + mastery * 14 + Math.min(revisionCount, 10) * 1.5;
}

function daysBetween(iso: string | null): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return null;
  return Math.max(0, Math.floor((Date.now() - t) / 86400000));
}

function urgency(days: number | null, retentionScore: number): KnowledgeNode["revision_urgency"] {
  if (days == null) return "later";
  if (retentionScore < 0.5 || days >= 14) return "overdue";
  if (retentionScore < 0.7 || days >= 7) return "today";
  if (retentionScore < 0.85 || days >= 5) return "tomorrow";
  return "later";
}

function toBand(mastery: number): MasteryBand {
  if (mastery >= 0.75) return "mastered";
  if (mastery >= 0.45) return "progressing";
  return "weak";
}

function nodeFromRevision(r: RevisionItem, revisionCount = 0): KnowledgeNode {
  const mastery = clamp01((r.mastery ?? 0) / 100 || (r.mastery ?? 0));
  const days = daysBetween(r.last_practiced_at);
  const stability = memoryStability(mastery, revisionCount);
  const ret = retention(days ?? 0, stability);
  const next = r.last_practiced_at
    ? new Date(new Date(r.last_practiced_at).getTime() + stability * 86400000).toISOString()
    : null;
  return {
    concept_id: r.concept_id,
    title: r.title,
    subject: r.subject,
    chapter: r.chapter,
    mastery,
    confidence: clamp01(mastery * 0.7 + ret * 0.3),
    band: toBand(mastery),
    last_practiced_at: r.last_practiced_at,
    days_since_practice: days,
    revision_count: revisionCount,
    forgetting_probability: clamp01(1 - ret),
    retention_score: ret,
    next_review_at: next,
    memory_stability_days: Math.round(stability),
    revision_urgency: urgency(days, ret),
  };
}

/** Rasch-style ability θ from overall accuracy (0..100). */
function abilityTheta(accuracy: number): number {
  const p = clamp(accuracy / 100, 0.01, 0.99);
  return clamp(Math.log(p / (1 - p)), -3, 3);
}

function difficultyFromTheta(theta: number): DifficultyBand {
  if (theta < -0.5) return "easy";
  if (theta > 0.7) return "hard";
  return "medium";
}

function buildAdaptive(si: StudentIntelligence): AdaptiveDifficulty {
  const acc = si.performance.overall_accuracy ?? 50;
  const theta = abilityTheta(acc);
  const band = difficultyFromTheta(theta);
  return {
    ability_theta: Number(theta.toFixed(2)),
    suggested_band: band,
    ai_explanation_depth: theta < -0.3 ? "deep" : theta > 0.6 ? "concise" : "standard",
    quiz_difficulty: band,
    mock_difficulty: band,
    practice_difficulty: band,
    flashcard_new_per_day: clamp(Math.round(6 + theta * 4), 4, 20),
  };
}

function buildDaily(si: StudentIntelligence): DailyLearningModel {
  const streak = si.performance.streak ?? { current: 0, longest: 0 };
  const st = si.performance.study_time ?? { today_minutes: 0, week_minutes: 0 };
  const target = si.identity?.daily_study_minutes ?? 60;
  const consistency = clamp01(((st as { week_minutes?: number }).week_minutes ?? 0) / (target * 7 || 1));
  const momentum: DailyLearningModel["learning_momentum"] =
    consistency > 0.75 ? "gaining" : consistency > 0.4 ? "steady" : "slipping";
  const burnout: DailyLearningModel["burnout_risk"] =
    (st as { today_minutes?: number }).today_minutes && (st.today_minutes ?? 0) > target * 2.5
      ? "high"
      : streak.current > 30 && consistency < 0.4
        ? "medium"
        : "low";
  return {
    streak_current: streak.current ?? 0,
    streak_longest: streak.longest ?? 0,
    today_minutes: st.today_minutes ?? 0,
    weekly_minutes: (st as { week_minutes?: number }).week_minutes ?? 0,
    consistency_score: Number(consistency.toFixed(2)),
    learning_momentum: momentum,
    burnout_risk: burnout,
    missed_goals_last_7d: Math.max(0, 7 - Math.round(consistency * 7)),
    avg_focus_minutes: Math.round(((st as { week_minutes?: number }).week_minutes ?? 0) / 7),
  };
}

function buildReadiness(
  si: StudentIntelligence,
  nodes: KnowledgeNode[],
  daily: DailyLearningModel,
): ReadinessBreakdown {
  const base = si.performance.exam_readiness ?? 0;
  const masteredRatio = nodes.length ? nodes.filter((n) => n.band === "mastered").length / nodes.length : 0;
  const retentionAvg = nodes.length ? nodes.reduce((s, n) => s + n.retention_score, 0) / nodes.length : 0.7;
  const drivers: ReadinessBreakdown["drivers"] = [
    { label: "Syllabus coverage", contribution: Math.round(masteredRatio * 35), direction: masteredRatio > 0.5 ? "up" : "flat" },
    { label: "Retention quality", contribution: Math.round(retentionAvg * 25), direction: retentionAvg > 0.7 ? "up" : "down" },
    { label: "Study consistency", contribution: Math.round(daily.consistency_score * 20), direction: daily.learning_momentum === "gaining" ? "up" : daily.learning_momentum === "slipping" ? "down" : "flat" },
    { label: "Mock accuracy", contribution: Math.round(((si.performance.overall_accuracy ?? 0) / 100) * 20), direction: (si.performance.overall_accuracy ?? 0) >= 60 ? "up" : "down" },
  ];
  const score = clamp(Math.round(drivers.reduce((s, d) => s + d.contribution, 0)), 0, 100);
  const dominant = [...drivers].sort((a, b) => b.contribution - a.contribution)[0];
  const narrative = `Readiness ${score}% — driven mainly by ${dominant.label.toLowerCase()} (${dominant.contribution} pts). Base signal ${Math.round(base)}%.`;
  return { score, delta_7d: score - Math.round(base), drivers, narrative };
}

function buildRecommendations(
  si: StudentIntelligence,
  nodes: KnowledgeNode[],
  adaptive: AdaptiveDifficulty,
  daily: DailyLearningModel,
): AdaptiveRecommendation[] {
  const recs: AdaptiveRecommendation[] = [];

  // 1. Highest-urgency revisions first — biggest expected retention gain.
  for (const n of nodes.filter((x) => x.revision_urgency === "overdue").slice(0, 3)) {
    recs.push({
      id: `revise:${n.concept_id}`,
      kind: "revise_topic",
      title: `Revise ${n.title}`,
      reason: `Retention dropped to ${Math.round(n.retention_score * 100)}% — forgetting risk ${Math.round(n.forgetting_probability * 100)}%.`,
      priority: 1,
      expected_impact: 0.8 * n.forgetting_probability + 0.2,
      concept_id: n.concept_id,
    });
  }

  // 2. Weak-concept practice at adapted difficulty.
  for (const n of nodes.filter((x) => x.band === "weak").slice(0, 2)) {
    recs.push({
      id: `pyq:${n.concept_id}`,
      kind: "practice_pyq",
      title: `PYQ set on ${n.title}`,
      reason: `Weak mastery (${Math.round(n.mastery * 100)}%). Practicing PYQs at ${adaptive.practice_difficulty} difficulty targets the gap.`,
      priority: 2,
      expected_impact: 0.7,
      concept_id: n.concept_id,
    });
  }

  // 3. Reinforce momentum — mock or flashcards depending on consistency.
  if (daily.consistency_score >= 0.5) {
    recs.push({
      id: "mock:next",
      kind: "take_mock",
      title: `Take a ${adaptive.mock_difficulty} mock`,
      reason: `Consistency is ${Math.round(daily.consistency_score * 100)}% — you're ready for a full-length calibration.`,
      priority: 3,
      expected_impact: 0.6,
    });
  } else {
    recs.push({
      id: "flash:daily",
      kind: "review_flashcards",
      title: `Review ${adaptive.flashcard_new_per_day} flashcards`,
      reason: `Rebuild the daily habit — ${daily.streak_current}-day streak, ${daily.missed_goals_last_7d} missed goals last week.`,
      priority: 3,
      expected_impact: 0.5,
    });
  }

  // 4. Fold in Recommendation Engine outputs so this stays the ONE feed.
  for (const r of (si.recommendations ?? []).slice(0, 3)) {
    recs.push({
      id: `sil:${r.id ?? r.title}`,
      kind: "ai_conversation",
      title: r.title,
      reason: r.reason,
      priority: clamp(r.priority as number, 1, 5) as AdaptiveRecommendation["priority"],
      expected_impact: 0.5,
    });
  }

  return recs.sort((a, b) => a.priority - b.priority || b.expected_impact - a.expected_impact).slice(0, 8);
}

// ─── Server function ────────────────────────────────────────────────────────

export const getStudentLearningIntelligence = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async (): Promise<StudentLearningIntelligence> => {
    const si = (await (getStudentIntelligence as unknown as () => Promise<StudentIntelligence>)()) as StudentIntelligence;

    const weakNodes = si.mastery.weak.map((t) => nodeFromRevision({
      concept_id: t.concept_id,
      title: t.title,
      subject: t.subject,
      chapter: t.chapter,
      mastery: t.mastery,
      last_practiced_at: t.last_practiced_at ?? null,
      due_bucket: "later",
    }));
    const strongNodes = si.mastery.strong.map((t) => nodeFromRevision({
      concept_id: t.concept_id,
      title: t.title,
      subject: t.subject,
      chapter: t.chapter,
      mastery: t.mastery,
      last_practiced_at: t.last_practiced_at ?? null,
      due_bucket: "later",
    }, 2));
    const nodes = [...weakNodes, ...strongNodes];

    const adaptive = buildAdaptive(si);
    const daily = buildDaily(si);
    const readiness = buildReadiness(si, nodes, daily);
    const recommendations = buildRecommendations(si, nodes, adaptive, daily);

    const dueForReview = nodes
      .filter((n) => n.revision_urgency === "overdue" || n.revision_urgency === "today")
      .sort((a, b) => b.forgetting_probability - a.forgetting_probability);

    return {
      generated_at: new Date().toISOString(),
      exam_slug: si.identity?.exam_slug ?? null,
      knowledge_graph: {
        nodes,
        weak: weakNodes,
        strong: strongNodes,
        due_for_review: dueForReview,
        coverage: {
          mastered: si.performance.mastery?.mastered ?? 0,
          progressing: si.performance.mastery?.progressing ?? 0,
          weak: si.performance.mastery?.weak ?? 0,
          total:
            (si.performance.mastery?.mastered ?? 0) +
            (si.performance.mastery?.progressing ?? 0) +
            (si.performance.mastery?.weak ?? 0),
        },
      },
      adaptive,
      daily,
      readiness,
      recommendations,
      meta: { schema_version: 1, source: "student-learning-intelligence" },
    };
  });
