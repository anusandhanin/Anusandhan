/**
 * Beta Instrumentation — qualitative signals (RC1 Experience).
 *
 * Thin wrapper on top of `platform-analytics` for the *qualitative*
 * signals we care about for RC2 prioritisation (abandonment,
 * recommendation acceptance, empty search, time-to-first-action).
 */

import { trackEvent } from "@/lib/platform-analytics";

export const betaInstrumentation = {
  workflowAbandoned: (u: string, workflow: string, step: string, reason?: string) =>
    trackEvent({ user_id: u, category: "session", name: "beta.workflow_abandoned",
      payload: { workflow, step, reason } }),

  recommendationAccepted: (u: string, recommendation_id: string, kind: string) =>
    trackEvent({ user_id: u, category: "session", name: "beta.recommendation_accepted",
      payload: { recommendation_id, kind } }),

  recommendationDismissed: (u: string, recommendation_id: string, kind: string) =>
    trackEvent({ user_id: u, category: "session", name: "beta.recommendation_dismissed",
      payload: { recommendation_id, kind } }),

  moduleResumed: (u: string, module: string, seconds_since_last: number) =>
    trackEvent({ user_id: u, category: "session", name: "beta.module_resumed",
      payload: { module, seconds_since_last } }),

  emptySearch: (u: string, query: string) =>
    trackEvent({ user_id: u, category: "navigation", name: "beta.empty_search",
      payload: { query: query.slice(0, 120) } }),

  timeToFirstAction: (u: string, ms: number, first_action: string) =>
    trackEvent({ user_id: u, category: "session", name: "beta.time_to_first_action",
      payload: { ms, first_action } }),

  learningPathTraversed: (u: string, from_module: string, to_module: string) =>
    trackEvent({ user_id: u, category: "navigation", name: "beta.learning_path",
      payload: { from_module, to_module } }),
};
