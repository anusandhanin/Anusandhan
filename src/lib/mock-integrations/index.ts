// Phase 7 — MockTestStudio integration layer.
// Lightweight adapters that expose the shared MockInsight, MockAnalyticsViewModel,
// and MockDashboardMetrics to other Anusandhan surfaces (Home, Raman, Planner,
// Daily Mission, Notifications, Knowledge Graph, Gamification) without
// duplicating any business logic.

export * from "./deep-links";
export * from "./mock-home.integration";
export * from "./mock-raman.integration";
export * from "./mock-planner.integration";
export * from "./mock-daily-mission.integration";
export * from "./mock-notifications.integration";
export * from "./mock-knowledge.integration";
export * from "./mock-gamification.integration";
