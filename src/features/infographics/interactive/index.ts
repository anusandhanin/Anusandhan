/**
 * Phase 5 barrel — Interactive Infographics & Learning Experiences.
 *
 * Import from here to consume the full interactive surface without
 * touching the editor or Phase-4 learning modules directly:
 *
 *   import { canvas, walkthrough, quiz, overlay } from
 *     "@/features/infographics/interactive";
 */

export * as types from "./types";
export * as canvas from "./canvas/controller";
export * as detailLevel from "./canvas/detail-level";
export * as walkthrough from "./walkthrough/planner";
export * as walkthroughRaman from "./walkthrough/raman";
export * as quiz from "./quiz/micro-quiz";
export * as timeline from "./timeline/playback";
export * as animations from "./animations/presets";
export * as knowledgeGraph from "./knowledge/node-graph";
export * as overlay from "./overlay/mastery-overlay";
export * as story from "./story/narrator";
export * as compare from "./compare/diff";
export * as examLens from "./exam-lens/lens";
export * as memory from "./memory/hooks";
export * as liveMetrics from "./hooks/live-metrics";
export * as utils from "./utils";
export * as futureExtensions from "./extension-points.future";
