/**
 * Mock Tests → LCR adapter.
 *
 * Registers the existing Mock Test engine as a first-class capability
 * WITHOUT rewriting it. The adapter maps the universal
 * LearningLaunchPayload into the existing MockLaunchPayload and delegates
 * to the mock-tests orchestrator + recommendation modules.
 *
 * Existing Mock Test callers continue to use MockLaunchPayload directly;
 * this adapter is the bridge for registry-driven consumers (Home,
 * Classroom, Exam Hub, Raman, Search, Planner).
 */

import { registerLearningCapability } from "../registry";
import type { LearningCapability, CapabilityRecommendation } from "../capability";
import type { LearningLaunchPayload } from "../launch-contract";
import type { LearningIntent } from "../intents";

import { recommendMocks } from "@/lib/mock-tests/recommendations";
import { computePersonalization } from "@/lib/mock-tests/personalization";
import { publishLaunchPayload } from "@/lib/mock-tests/launch-bus";
import { MOCK_LAUNCH_ROUTE } from "@/lib/mock-tests/launch-contract";
import type {
  MockLaunchPayload,
  MockLaunchMode,
  MockLaunchScope,
  MockLearningIntent,
} from "@/lib/mock-tests/launch-contract";

const INTENT_TO_MOCK: Partial<Record<LearningIntent, MockLearningIntent>> = {
  revise: "revision",
  practice: "practice",
  test: "assessment",
  mock: "assessment",
  assessment: "assessment",
  "weak-topic": "weak-topic",
  "exam-readiness": "exam-readiness",
  "confidence-check": "confidence-check",
  "daily-mission": "daily-mission",
  scheduled: "scheduled",
  review: "review",
  recovery: "recovery",
  recommendation: "recommendation",
};

function toMockPayload(p: LearningLaunchPayload): MockLaunchPayload {
  const ctx = p.context ?? {};
  const meta = (p.metadata ?? {}) as Record<string, unknown>;
  return {
    source: (p.source as MockLaunchPayload["source"]) ?? "unknown",
    mode: ((meta.mode as MockLaunchMode) ?? "create"),
    scope: ((meta.scope as MockLaunchScope) ?? (ctx.chapterId ? "chapter"
      : ctx.subjectId ? "subject" : ctx.examId ? "exam"
      : ctx.topic ? "topic" : "generic")),
    intent: p.intent ? INTENT_TO_MOCK[p.intent] : undefined,
    metadata: {
      examId: ctx.examId,
      examName: ctx.exam,
      subjectId: ctx.subjectId,
      subject: ctx.subject,
      chapterId: ctx.chapterId,
      chapter: ctx.chapter,
      topic: ctx.topic,
      attemptId: p.attemptId,
      recommendationId: p.recommendationId,
      difficulty: ctx.difficulty,
      extras: meta,
    },
  };
}

function recToUniversal(rec: {
  id?: string; title: string; reason: string; priority: number;
  payload: MockLaunchPayload;
}): CapabilityRecommendation {
  return {
    capability: "mock-tests",
    intent: (rec.payload.intent as LearningIntent | undefined) ?? "mock",
    title: rec.title,
    reason: rec.reason,
    priority: rec.priority,
    payload: {
      capability: "mock-tests",
      source: rec.payload.source as LearningLaunchPayload["source"],
      intent: (rec.payload.intent as LearningIntent | undefined) ?? "mock",
      metadata: {
        mode: rec.payload.mode,
        scope: rec.payload.scope,
        ...(rec.payload.metadata ?? {}),
      },
      recommendationId: rec.id,
    },
  };
}

const capability: LearningCapability = {
  id: "mock-tests",
  title: "Mock Tests",
  description: "Adaptive full-length, sectional, weak-area and revision mocks.",
  icon: "clipboard-check",
  workspace: "standalone",
  entryPoints: ["home", "classroom", "exam-hub", "planner", "raman", "search"],
  supportedIntents: [
    "mock", "test", "assessment", "practice", "revise", "review",
    "weak-topic", "exam-readiness", "confidence-check", "daily-mission",
    "scheduled", "recovery", "recommendation",
  ],
  dependencies: ["mistake-book", "revision", "notes"],
  postCompletionActions: ["mistake-book", "revision", "flashcards", "notes"],
  recommendationPriority: 8,

  launch: async (payload) => {
    publishLaunchPayload(toMockPayload(payload));
    if (typeof window !== "undefined") window.location.assign(MOCK_LAUNCH_ROUTE);
  },
  resume: async (payload) => {
    publishLaunchPayload({ ...toMockPayload(payload), mode: "resume" });
    if (typeof window !== "undefined") window.location.assign(MOCK_LAUNCH_ROUTE);
  },
  recommend: async (ctx) => {
    const recs = recommendMocks({
      source: "recommendation",
      examName: ctx.exam,
      subject: ctx.subject,
      chapter: ctx.chapter,
      daysUntilExam: ctx.examCountdownDays,
    });
    return recs.map(recToUniversal);
  },
  analytics: (ctx) => {
    const p = computePersonalization({
      examName: ctx.exam, subject: ctx.subject,
    });
    return {
      capability: "mock-tests",
      attempts: p.attempts,
      accuracyPct: p.accuracyPct ?? undefined,
    };
  },
  searchIntents: () => [
    { patterns: [/mock\s*test|full[- ]?length|sectional|pyq mock/i],
      intent: "mock", reason: "Launch a mock test", priority: 0.9 },
    { patterns: [/am i ready|exam readiness|test me/i],
      intent: "exam-readiness", reason: "Run a readiness check", priority: 0.85 },
    { patterns: [/practice|drill me/i],
      intent: "practice", reason: "Adaptive practice mock", priority: 0.7 },
    { patterns: [/revise|revision mock/i],
      intent: "revise", reason: "Revision mock", priority: 0.75 },
    { patterns: [/weak|struggle|blind spot/i],
      intent: "weak-topic", reason: "Focus mock on weak topics", priority: 0.8 },
    { patterns: [/resume|continue/i],
      intent: "mock", reason: "Resume your in-progress mock", priority: 0.95 },
  ],
};

let registered = false;
export function registerMockTestsCapability(): void {
  if (registered) return;
  registered = true;
  registerLearningCapability(capability);
}
