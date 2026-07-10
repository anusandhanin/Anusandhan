import { computeFunnel, eventCounts, listEvents } from "./events";
import { listCohorts } from "./cohorts";

/**
 * Product insights aggregator (P22.1).
 *
 * Combines the beta event buffer with cohort definitions to produce a
 * lightweight snapshot for the admin dashboard. No external analytics
 * calls — safe on Workers.
 */

export interface InsightsSnapshot {
  generatedAt: string;
  events: {
    total: number;
    unique: number;
    counts: Record<string, number>;
  };
  activeUsers: {
    last24h: number;
    last7d: number;
    last30d: number;
  };
  funnels: {
    onboarding: ReturnType<typeof computeFunnel>;
    activation: ReturnType<typeof computeFunnel>;
  };
  cohorts: number;
}

const ONBOARDING_STEPS = [
  "signup",
  "email_verified",
  "onboarding_completed",
  "first_study_session",
  "first_ai_interaction",
];

const ACTIVATION_STEPS = [
  "first_study_session",
  "first_note_created",
  "first_flashcard",
  "first_quiz_completed",
  "first_mock_completed",
];

function activeUsersSince(hours: number): number {
  const since = new Date(Date.now() - hours * 3600_000).toISOString();
  const events = listEvents({ since });
  const users = new Set<string>();
  for (const e of events) if (e.userId) users.add(e.userId);
  return users.size;
}

export function getInsightsSnapshot(): InsightsSnapshot {
  const counts = eventCounts();
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const uniqueUsers = new Set<string>();
  for (const e of listEvents({ limit: 5000 })) if (e.userId) uniqueUsers.add(e.userId);

  return {
    generatedAt: new Date().toISOString(),
    events: {
      total,
      unique: uniqueUsers.size,
      counts,
    },
    activeUsers: {
      last24h: activeUsersSince(24),
      last7d: activeUsersSince(24 * 7),
      last30d: activeUsersSince(24 * 30),
    },
    funnels: {
      onboarding: computeFunnel(ONBOARDING_STEPS),
      activation: computeFunnel(ACTIVATION_STEPS),
    },
    cohorts: listCohorts().length,
  };
}
