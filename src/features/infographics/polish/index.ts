/**
 * Infographics Studio — Phase 6: Production Polish, Premium UX & Delight.
 *
 * This layer does not add new subsystems. It hardens every touch point of
 * the studio so it *feels* like a professional product: onboarding,
 * inspiring empty states, sub-250ms motion, meaningful skeletons, premium
 * iconography, template metadata, smart recommendations, AI confidence,
 * live previews, right-click menus, command palette, keyboard shortcuts,
 * design tokens, error handling, success moments, smart tips, recently-used
 * memory, analytics, accessibility, and performance budgets.
 *
 * Folders:
 *   onboarding/       – 5-step first-time experience with Skip
 *   empty-states/     – contextual empty states with example seeds
 *   motion/           – <250ms animation primitives w/ reduced-motion
 *   skeletons/        – realistic loading previews
 *   icons/            – subject-aware icon language (no emoji)
 *   templates-meta/   – difficulty, best-for, study-time, popular badge
 *   recommendations/  – context-aware suggestions (planner, weak topics)
 *   confidence/       – Raman confidence surface (why + alternatives)
 *   preview/          – alive preview cards
 *   context-menu/     – right-click actions on blocks
 *   command-palette/  – Cmd+K search across the studio
 *   shortcuts/        – keyboard shortcut registry + documentation
 *   tokens/           – design token audit + accessors
 *   errors/           – premium error screens, offline, autosave recovery
 *   success/          – celebration moments (confetti, achievements)
 *   tips/             – smart, context-aware, self-dismissing tooltips
 *   recent/           – MRU tracking for themes, palettes, types, templates
 *   perf/             – performance budget definitions + timers
 *   a11y/             – audit helpers (contrast, keyboard, screen reader)
 *   analytics/        – wizard funnels, template popularity, outcomes
 *   audit/            – final production checklist
 *
 * Every module is tree-shakable and safe to import from routes, editor
 * components, or wizard steps.
 */

export * as onboarding from "./onboarding";
export * as emptyStates from "./empty-states";
export * as motion from "./motion";
export * as skeletons from "./skeletons";
export * as icons from "./icons";
export * as templatesMeta from "./templates-meta";
export * as recommendations from "./recommendations";
export * as confidence from "./confidence";
export * as preview from "./preview";
export * as contextMenu from "./context-menu";
export * as commandPalette from "./command-palette";
export * as shortcuts from "./shortcuts";
export * as tokens from "./tokens";
export * as errors from "./errors";
export * as success from "./success";
export * as tips from "./tips";
export * as recent from "./recent";
export * as perf from "./perf";
export * as a11y from "./a11y";
export * as analyticsPolish from "./analytics";
export * as audit from "./audit";
