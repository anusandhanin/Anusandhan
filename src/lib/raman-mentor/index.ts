// Raman Mentor — public surface.
//
// Pure intelligence & reasoning layer. No UI, no routes, no schema.
// Wire from existing surfaces (Reader, Notes, Flashcards, Quiz, Mocks,
// Planner, Ask Raman) by calling `ingestSession` after activity and
// `buildReasoningContext` before responses.

// Core intelligence primitives
export * from "./knowledge-profile";
export * from "./semantic-memory";
export * from "./misconceptions";
export * from "./teaching-style";
export * from "./cross-feature";
export * from "./recommendations";
export * from "./reasoning-engine";
export * from "./session-intelligence";
export * from "./mentor-insights";

// Shared surface adapters — the single entry point every learning
// surface (Reader, Notes, Flashcards, Quiz, Mock Tests, Study Planner,
// Learning Dashboard) MUST use to consume the mentor layer.
export * from "./adapters";

// Legacy mentor coordination layer (used by mentor console/dashboard/review routes)
export * from "./mentor-coordinator";
export * from "./mentor-state";
export * from "./mentor-profile";
export * from "./mentor-planner";
export * from "./mentor-dashboard";
export * from "./mentor-events";
export * from "./weak-topic-engine";
export * from "./intervention-engine";
export * from "./motivation-engine";
export * from "./burnout-detector";
export * from "./readiness-predictor";
export * from "./accountability";
export * from "./unified-calendar";
export * from "./weekly-review";
export * from "./monthly-review";
