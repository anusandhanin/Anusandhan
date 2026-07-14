/**
 * Home surface picker — chooses the single best mock-related action to
 * feature on Home based on the student's current learning state.
 *
 * Pure function. Uses only signals the platform already computes:
 * personalization snapshot + resume state + adaptive recommendations.
 */

import { computePersonalization } from "./personalization";
import { recommendMocks, type MockRecommendation } from "./recommendations";
import { getResumeState } from "./orchestrator";
import type { MockLaunchPayload } from "./launch-contract";

export interface HomeMockSurface {
  kind:
    | "resume"
    | "revision"
    | "retry-weak-topics"
    | "daily-mission"
    | "full-length-due"
    | "confidence-check"
    | "adaptive-practice"
    | "sectional-practice"
    | "recommended";
  title: string;
  reason: string;
  priority: number;
  payload: MockLaunchPayload;
}

export interface HomeSurfaceContext {
  examName?: string;
  subject?: string;
  daysUntilExam?: number;
  hasDailyMission?: boolean;
}

export function pickHomeMockSurface(ctx: HomeSurfaceContext = {}): HomeMockSurface | null {
  const resume = getResumeState();
  if (resume) {
    return {
      kind: "resume",
      title: "Continue your mock test",
      reason: `${resume.pct}% done · ${resume.remainingMin} min left`,
      priority: 1,
      payload: {
        source: "home", mode: "resume", scope: "generic",
        intent: "practice",
        metadata: { attemptId: resume.attempt.id },
      },
    };
  }

  const personalization = computePersonalization({
    examName: ctx.examName, subject: ctx.subject,
  });

  // Exam approaching → full-length mock
  if ((ctx.daysUntilExam ?? Infinity) <= 14 && ctx.examName) {
    return {
      kind: "full-length-due",
      title: "Full-length mock is due",
      reason: `${ctx.daysUntilExam} days to your exam`,
      priority: 0.95,
      payload: {
        source: "home", mode: "full", scope: "exam",
        intent: "exam-readiness",
        metadata: { examName: ctx.examName },
      },
    };
  }

  // Daily mission set → surface the daily mock
  if (ctx.hasDailyMission) {
    return {
      kind: "daily-mission",
      title: "Today's mission mock",
      reason: "10 questions across your focus concepts",
      priority: 0.9,
      payload: {
        source: "home", mode: "create", scope: "generic",
        intent: "daily-mission",
      },
    };
  }

  // Weak topics → retry weak topics
  if (personalization.weakTopics.length > 0) {
    return {
      kind: "retry-weak-topics",
      title: `Practice ${personalization.weakTopics[0]}`,
      reason: "Focus mock on your weak topics",
      priority: 0.85,
      payload: {
        source: "home", mode: "weak-area", scope: "topic",
        intent: "weak-topic",
        metadata: { topic: personalization.weakTopics[0], weakTopics: personalization.weakTopics },
      },
    };
  }

  // Retention slipping → revision mock
  if (personalization.daysSinceLastAttempt != null && personalization.daysSinceLastAttempt >= 3 && personalization.attempts > 0) {
    return {
      kind: "revision",
      title: "Revision mock ready",
      reason: `${personalization.daysSinceLastAttempt} days since your last mock`,
      priority: 0.8,
      payload: {
        source: "home", mode: "revision", scope: "generic",
        intent: "revision",
      },
    };
  }

  // Low accuracy → confidence check
  if (personalization.accuracyPct != null && personalization.accuracyPct < 55) {
    return {
      kind: "confidence-check",
      title: "Confidence check",
      reason: `Recent accuracy ${personalization.accuracyPct}%`,
      priority: 0.75,
      payload: {
        source: "home", mode: "create", scope: "generic",
        intent: "confidence-check",
      },
    };
  }

  // Fresh student → adaptive practice
  if (personalization.attempts === 0) {
    return {
      kind: "adaptive-practice",
      title: "Start with an adaptive practice mock",
      reason: "Warm up with a short, adaptive set",
      priority: 0.7,
      payload: {
        source: "home", mode: "adaptive", scope: "generic",
        intent: "practice",
      },
    };
  }

  // Fall back to the top ranked recommendation
  const [top] = recommendMocks({
    source: "recommendation",
    examName: ctx.examName, subject: ctx.subject,
    daysUntilExam: ctx.daysUntilExam,
  });
  return topToSurface(top);
}

function topToSurface(rec: MockRecommendation | undefined): HomeMockSurface | null {
  if (!rec) return null;
  return {
    kind: "recommended",
    title: rec.title,
    reason: rec.reason,
    priority: rec.priority,
    payload: rec.payload,
  };
}
