/**
 * Flashcards V5 — Invisible Excellence layer.
 *
 * V5 is not a new workflow. It's a set of pure, deterministic modules
 * that make the existing review experience feel calmer, more personal,
 * and more responsive without adding a single new page or persistent
 * control. Each module is small, unit-testable, and free of React.
 *
 * Adoption is opt-in per surface — the V4 review flow keeps working
 * unchanged while consumers gradually swap generic surfaces for the
 * V5 primitives (MemoryHeatmapCard, NextActionCard, EmotionalToast).
 */

export * from "./motion";
export * from "./progressive";
export * from "./predictive";
export * from "./heatmap";
export * from "./continuity";
export * from "./next-action";
export * from "./emotion";
export * from "./preload";
