// Phase 6 — MockInsightEngine.
// Deterministic interpretation layer above analytics. Consumes the shared
// MockAnalyticsViewModel and produces a structured, typed insight object
// that AI Review, Raman Mentor, Home Dashboard, Study Planner, etc. can
// all consume without recomputing stats.

import type {
  MockAnalyticsViewModel,
  MistakeBreakdown,
} from "../analytics/analytics-view-model";
import type { SubjectStat } from "../dashboard/metrics";

// ---------- Types ----------

export type InsightConfidence = "low" | "medium" | "high";
export type InsightSeverity = "low" | "medium" | "high";

export type StrengthInsight = {
  key: string;
  accuracy: number;
  attempts: number;
  confidence: InsightConfidence;
};

export type WeaknessInsight = {
  key: string;
  accuracy: number;
  attempts: number;
  severity: InsightSeverity;
  confidence: InsightConfidence;
  practicePriority: number; // 1 = highest
};

export type MistakeCategory =
  | "conceptual"
  | "careless"
  | "guessing"
  | "time_pressure"
  | "skipped";

export type MistakeInsight = {
  category: MistakeCategory;
  count: number;
  share: number; // 0–1 of total mistakes
  label: string;
};

export type TimeInsight = {
  pacingScore: number;      // 0–100
  avgSecPerQ: number;
  slowSections: string[];
  rushedSections: string[];
  recommendedPacingSec: number;
};

export type PerformanceInsight = {
  readiness: number;
  predictedPercentile: number;
  confidenceScore: number;
  consistencyScore: number;
  momentum: "improving" | "steady" | "declining";
  examConfidence: "low" | "medium" | "high";
};

export type RevisionPriority = {
  order: number;
  key: string;
  reason: string;
};

export type ActionKind =
  | "practice_weak_topic"
  | "attempt_pyq"
  | "read_notes"
  | "generate_flashcards"
  | "revise_mind_map"
  | "adaptive_mock"
  | "retry_mock"
  | "full_length";

export type RecommendedAction = {
  id: string;
  kind: ActionKind;
  title: string;
  description: string;
  destination: "library" | "create" | "pyq" | "notes" | "flashcards" | "mindmap" | "runner";
  priority: number; // 1 = highest
};

export type MockInsight = {
  generatedAt: number;
  hasData: boolean;
  performance: PerformanceInsight;
  strengths: StrengthInsight[];
  weaknesses: WeaknessInsight[];
  mistakes: MistakeInsight[];
  time: TimeInsight;
  revisionPlan: RevisionPriority[];
  actions: RecommendedAction[];
};

// ---------- Helpers ----------

function confidenceFor(attempts: number): InsightConfidence {
  if (attempts >= 20) return "high";
  if (attempts >= 8) return "medium";
  return "low";
}

function severityFor(accuracy: number): InsightSeverity {
  if (accuracy < 35) return "high";
  if (accuracy < 55) return "medium";
  return "low";
}

function subjectKey(s: SubjectStat): string {
  return s.key;
}

function mistakeLabel(cat: MistakeCategory): string {
  switch (cat) {
    case "conceptual": return "Conceptual gaps";
    case "careless": return "Careless slips";
    case "guessing": return "Guessing";
    case "time_pressure": return "Time-pressure";
    case "skipped": return "Skipped";
  }
}

function toMistakeInsights(m: MistakeBreakdown): MistakeInsight[] {
  const total = Math.max(1, m.total);
  const raw: { category: MistakeCategory; count: number }[] = [
    { category: "conceptual", count: m.conceptual },
    { category: "careless", count: m.careless },
    { category: "guessing", count: m.guessing },
    { category: "time_pressure", count: m.overconfident },
    { category: "skipped", count: m.skipped },
  ];
  return raw
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count)
    .map((r) => ({
      category: r.category,
      count: r.count,
      share: r.count / total,
      label: mistakeLabel(r.category),
    }));
}

// ---------- Builder ----------

export function buildMockInsight(vm: MockAnalyticsViewModel): MockInsight {
  const hasData = vm.submittedAttempts.length > 0;

  // Performance ----------------------------------------------------------
  const momentum: PerformanceInsight["momentum"] =
    vm.trendDelta > 3 ? "improving" : vm.trendDelta < -3 ? "declining" : "steady";

  const performance: PerformanceInsight = {
    readiness: Math.round(vm.readiness),
    predictedPercentile: Math.round(vm.percentileEstimate),
    confidenceScore: Math.round(vm.confidenceScore),
    consistencyScore: Math.round(vm.consistencyScore),
    momentum,
    examConfidence: vm.predictions.examConfidence,
  };

  // Strengths / weaknesses ----------------------------------------------
  const strengths: StrengthInsight[] = vm.strongSubjects.slice(0, 5).map((s) => ({
    key: subjectKey(s),
    accuracy: Math.round(s.accuracy),
    attempts: s.total,
    confidence: confidenceFor(s.total),
  }));

  const weakSorted = [...vm.weakSubjects].sort((a, b) => a.accuracy - b.accuracy);
  const weaknesses: WeaknessInsight[] = weakSorted.slice(0, 6).map((s, i) => ({
    key: subjectKey(s),
    accuracy: Math.round(s.accuracy),
    attempts: s.total,
    severity: severityFor(s.accuracy),
    confidence: confidenceFor(s.total),
    practicePriority: i + 1,
  }));

  // Mistakes ------------------------------------------------------------
  const mistakes = toMistakeInsights(vm.mistakes);

  // Time ----------------------------------------------------------------
  const slow = vm.timeManagement.slowestSection ? [vm.timeManagement.slowestSection.name] : [];
  const rushed = vm.timeManagement.fastestSection ? [vm.timeManagement.fastestSection.name] : [];
  const pacingScore = Math.max(
    0,
    Math.min(100, Math.round(100 - Math.abs(vm.timeManagement.avgSecPerQ - 60))),
  );
  const time: TimeInsight = {
    pacingScore,
    avgSecPerQ: Math.round(vm.timeManagement.avgSecPerQ),
    slowSections: slow,
    rushedSections: rushed,
    recommendedPacingSec: 60,
  };

  // Revision plan -------------------------------------------------------
  const revisionPlan: RevisionPriority[] = weaknesses.slice(0, 5).map((w, i) => ({
    order: i + 1,
    key: w.key,
    reason:
      w.severity === "high"
        ? `Accuracy is ${w.accuracy}% — needs concept revision before more practice.`
        : w.severity === "medium"
          ? `Accuracy ${w.accuracy}% — mixed practice will lift this quickly.`
          : `Accuracy ${w.accuracy}% — a short refresher will consolidate this.`,
  }));

  // Actions -------------------------------------------------------------
  const actions: RecommendedAction[] = [];
  if (weaknesses[0]) {
    actions.push({
      id: "act_weak_practice",
      kind: "practice_weak_topic",
      title: `Practice ${weaknesses[0].key}`,
      description: `Weakest area (${weaknesses[0].accuracy}%). A focused topic mock closes most of the gap.`,
      destination: "create",
      priority: 1,
    });
  }
  if (mistakes.find((m) => m.category === "conceptual")) {
    actions.push({
      id: "act_notes",
      kind: "read_notes",
      title: "Review concept notes",
      description: "Conceptual mistakes dominate — revisit fundamentals before more practice.",
      destination: "notes",
      priority: 2,
    });
  }
  if (mistakes.find((m) => m.category === "careless" || m.category === "time_pressure")) {
    actions.push({
      id: "act_flash",
      kind: "generate_flashcards",
      title: "Flashcards for quick recall",
      description: "Sharpen recall to reduce careless slips and speed up decisions.",
      destination: "flashcards",
      priority: 3,
    });
  }
  actions.push({
    id: "act_pyq",
    kind: "attempt_pyq",
    title: "Attempt a PYQ paper",
    description: "Anchor your prep to real exam patterns.",
    destination: "pyq",
    priority: 4,
  });
  if (performance.readiness >= 65) {
    actions.push({
      id: "act_full",
      kind: "full_length",
      title: "Take a full-length mock",
      description: "You're ready for a stamina test — simulate the real thing.",
      destination: "create",
      priority: 5,
    });
  } else {
    actions.push({
      id: "act_adaptive",
      kind: "adaptive_mock",
      title: "Adaptive mock",
      description: "Let the engine tune difficulty to your current level.",
      destination: "create",
      priority: 5,
    });
  }

  return {
    generatedAt: Date.now(),
    hasData,
    performance,
    strengths,
    weaknesses,
    mistakes,
    time,
    revisionPlan,
    actions: actions.sort((a, b) => a.priority - b.priority),
  };
}
