/**
 * Learning Intelligence Engine — the decision layer of Anusandhan.
 *
 * The Learning Capability Registry (LCR) declares WHAT the platform can
 * do. This engine decides WHAT IT SHOULD DO NEXT. It observes signals,
 * reasons about learning state, ranks capabilities, composes workflows,
 * schedules across horizons, and remembers outcomes — all while reusing
 * the existing signals/profile/analytics stacks. Nothing here duplicates
 * mastery, personalization, or the mock engine.
 *
 * Public API surface for consumers (Home, Raman, Search, Classroom,
 * Exam Hub, Planner, Notifications, Daily Mission).
 */

export * from "./state";
export * from "./scoring";
export * from "./decision-graph";
export * from "./compositions";
export * from "./horizons";
export * from "./sessions";
export * from "./memory";
export * from "./next-best-action";
