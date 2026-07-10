// Intent presets for the Smart Mock Generator.
// Presets are pure functions of exam context + dashboard metrics. UI never
// recomputes recommendations — it consumes what these builders return.

import type { LucideIcon } from "lucide-react";
import {
  Flag, Target, BookOpen, Trophy, Zap, Gauge, Wand2,
} from "lucide-react";
import type {
  ExamType, Difficulty, QType, TestMode,
} from "@/lib/mock-tests";
import type { MockDashboardMetrics } from "../dashboard/metrics";

export type IntentId =
  | "full_simulation"
  | "weak_areas"
  | "topic_revision"
  | "pyq_based"
  | "adaptive_challenge"
  | "quick_practice"
  | "custom";

export type Intent = {
  id: IntentId;
  label: string;
  short: string;
  description: string;
  icon: LucideIcon;
  minutesHint: string;
  recommended?: boolean;
  // Only PYQ redirects to the existing PYQ workflow; others feed the pipeline.
  route?: "pyq";
};

export type SmartPreset = {
  intent: IntentId;
  title: string;
  exam: ExamType;
  subject: string;
  chapters?: string[];
  sourceLabel: string;
  language: string;
  mode: TestMode;
  difficulty: Difficulty;
  count: number;
  durationMinutes: number;
  marksPerQuestion: number;
  negativeMarking: number;
  randomizeQuestions: boolean;
  randomizeOptions: boolean;
  types: QType[];
  currentAffairs: boolean;
  readinessImpact: number; // % points, rough estimate
  summary: {
    scope: string;
    subjects: string[];
    reason: string;
  };
};

/** Static intent catalog. `recommended` is decided by buildIntentCatalog(). */
const INTENTS_BASE: Omit<Intent, "recommended">[] = [
  {
    id: "full_simulation",
    label: "Full Exam Simulation",
    short: "Real exam conditions",
    description: "Official pattern, full length, balanced difficulty.",
    icon: Flag,
    minutesHint: "≈ 120–180 min",
  },
  {
    id: "weak_areas",
    label: "Practice Weak Areas",
    short: "Recover lost marks",
    description: "Targets your weakest subjects and recent mistakes.",
    icon: Target,
    minutesHint: "≈ 25–35 min",
  },
  {
    id: "topic_revision",
    label: "Topic Revision",
    short: "Consolidate what you know",
    description: "Pick a topic — everything else is prefilled.",
    icon: BookOpen,
    minutesHint: "≈ 20 min",
  },
  {
    id: "pyq_based",
    label: "PYQ-Based Mock",
    short: "From previous papers",
    description: "Reuses the existing PYQ paper workflow with smart presets.",
    icon: Trophy,
    minutesHint: "≈ 45–90 min",
    route: "pyq",
  },
  {
    id: "adaptive_challenge",
    label: "Adaptive Challenge",
    short: "Tuned to recent form",
    description: "Length and difficulty match your latest performance.",
    icon: Gauge,
    minutesHint: "≈ 20–40 min",
  },
  {
    id: "quick_practice",
    label: "Quick Practice",
    short: "One-tap mini mock",
    description: "10–20 questions, mixed difficulty, 15–20 minutes.",
    icon: Zap,
    minutesHint: "≈ 15–20 min",
  },
  {
    id: "custom",
    label: "Custom Mock",
    short: "Balanced starting point",
    description: "Smart defaults you can adjust before generating.",
    icon: Wand2,
    minutesHint: "≈ 30 min",
  },
];

export function buildIntentCatalog(metrics: MockDashboardMetrics): Intent[] {
  const submitted = metrics.submittedAttempts.length;
  const hasWeak = metrics.weakSubjects.length > 0;
  const recommended = new Set<IntentId>();
  if (submitted === 0) recommended.add("quick_practice");
  if (hasWeak && submitted >= 1) recommended.add("weak_areas");
  if (submitted >= 5) recommended.add("full_simulation");
  if (submitted >= 2 && metrics.avgAccuracy > 0 && metrics.avgAccuracy < 60) {
    recommended.add("topic_revision");
  }
  if (submitted >= 3) recommended.add("adaptive_challenge");

  return INTENTS_BASE.map((it) => ({ ...it, recommended: recommended.has(it.id) }));
}

/* ────────────────── preset builders ────────────────── */

const DEFAULT_EXAM: ExamType = "jee_main";

function pickExam(examName: string | null): ExamType {
  // The generation pipeline understands ExamType keys; when the Hub picks an
  // exam whose slug isn't in the local map, fall back to a general template.
  if (!examName) return DEFAULT_EXAM;
  const s = examName.toLowerCase();
  if (s.includes("neet")) return "neet";
  if (s.includes("advanced")) return "jee_advanced";
  if (s.includes("jee")) return "jee_main";
  if (s.includes("upsc")) return "upsc";
  if (s.includes("gate")) return "gate";
  if (s.includes("cat")) return "cat";
  if (s.includes("ssc")) return "ssc";
  if (s.includes("bank") || s.includes("ibps") || s.includes("sbi")) return "banking";
  return DEFAULT_EXAM;
}

export type PresetInputs = {
  metrics: MockDashboardMetrics;
  examName: string | null;
  topic?: string; // for topic_revision
};

export function buildSmartPreset(intent: IntentId, input: PresetInputs): SmartPreset {
  const { metrics, examName } = input;
  const exam = pickExam(examName);
  const weakest = metrics.weakSubjects[0]?.key;
  const nextWeak = metrics.weakSubjects.slice(0, 2).map((w) => w.key);
  const displayExam = examName || "your exam";

  const base = {
    exam,
    language: "English",
    marksPerQuestion: 4,
    negativeMarking: 1,
    randomizeQuestions: true,
    randomizeOptions: true,
    types: ["mcq_single"] as QType[],
    currentAffairs: false,
  };

  switch (intent) {
    case "full_simulation":
      return {
        ...base,
        intent,
        title: `${displayExam} — Full Simulation`,
        subject: "",
        sourceLabel: "Complete syllabus",
        mode: "exam",
        difficulty: "mixed",
        count: 90,
        durationMinutes: 180,
        readinessImpact: 5,
        summary: {
          scope: "Complete syllabus",
          subjects: ["All"],
          reason: "Benchmark under real exam conditions.",
        },
      };

    case "weak_areas": {
      const subjects = nextWeak.length ? nextWeak : ["General"];
      return {
        ...base,
        intent,
        title: `Weak Area Recovery — ${subjects.join(", ")}`,
        subject: subjects[0] ?? "",
        chapters: subjects.length > 1 ? subjects.slice(1) : undefined,
        sourceLabel: `Weak areas: ${subjects.join(", ")}`,
        mode: "practice",
        difficulty: "medium",
        count: 25,
        durationMinutes: 30,
        readinessImpact: 3,
        summary: {
          scope: "Focused practice",
          subjects,
          reason: weakest
            ? `Accuracy in ${weakest} is ${Math.round(metrics.weakSubjects[0]!.accuracy)}%.`
            : "Targets your weakest topics.",
        },
      };
    }

    case "topic_revision": {
      const topic = input.topic || weakest || "General";
      return {
        ...base,
        intent,
        title: `Revision — ${topic}`,
        subject: topic,
        sourceLabel: `Topic revision: ${topic}`,
        mode: "practice",
        difficulty: "mixed",
        count: 20,
        durationMinutes: 25,
        readinessImpact: 2,
        summary: {
          scope: "Single topic",
          subjects: [topic],
          reason: "Consolidate before adding new topics.",
        },
      };
    }

    case "adaptive_challenge": {
      const acc = metrics.avgAccuracy;
      const difficulty: Difficulty = acc >= 75 ? "hard" : acc >= 55 ? "medium" : "easy";
      const count = acc >= 75 ? 30 : 20;
      const duration = Math.max(20, Math.round(count * 1.25));
      return {
        ...base,
        intent,
        title: "Adaptive Challenge",
        subject: weakest || "",
        sourceLabel: "Adaptive challenge",
        mode: "practice",
        difficulty,
        count,
        durationMinutes: duration,
        readinessImpact: 4,
        summary: {
          scope: "Tuned to recent form",
          subjects: weakest ? [weakest] : ["Mixed"],
          reason: `Recent accuracy ${Math.round(acc)}% → ${difficulty} difficulty.`,
        },
      };
    }

    case "quick_practice":
      return {
        ...base,
        intent,
        title: "Quick Practice",
        subject: weakest || "",
        sourceLabel: "Quick practice",
        mode: "practice",
        difficulty: "mixed",
        count: 15,
        durationMinutes: 18,
        readinessImpact: 1,
        summary: {
          scope: "Mini mock",
          subjects: weakest ? [weakest] : ["Mixed"],
          reason: "Short, low-friction burst to keep momentum.",
        },
      };

    case "pyq_based":
      // Presented for consistency; actually routed to the PYQ workflow.
      return {
        ...base,
        intent,
        title: `${displayExam} — PYQ Mock`,
        subject: "",
        sourceLabel: "Previous year questions",
        mode: "exam",
        difficulty: "mixed",
        count: 30,
        durationMinutes: 60,
        readinessImpact: 3,
        summary: {
          scope: "Previous papers",
          subjects: ["From PYQ workflow"],
          reason: "Uses the existing PYQ paper studio with smart defaults.",
        },
      };

    case "custom":
    default:
      return {
        ...base,
        intent,
        title: "Custom Mock",
        subject: weakest || "",
        sourceLabel: "Custom",
        mode: "practice",
        difficulty: "mixed",
        count: 20,
        durationMinutes: 30,
        readinessImpact: 2,
        summary: {
          scope: "Balanced defaults",
          subjects: weakest ? [weakest] : ["Mixed"],
          reason: "Fine-tune before generation, or launch as-is.",
        },
      };
  }
}
