/**
 * Infographics Studio — modular architecture entry point.
 *
 * The runtime UI still lives in `src/routes/_authenticated/infographics.tsx`
 * (the route file), but every extractable subsystem — AI visual-type
 * selection, template registry, renderer, editor tools, export, gallery
 * data — belongs here so the studio can grow without a monolith.
 *
 * Folders:
 *   ai/         – topic → visual-type intelligence, generation pipeline
 *   templates/  – template catalog + subject bundles
 *   renderer/   – layout engine that turns blocks into printable pages
 *   editor/     – editor tools (text, icons, shapes, AI assist)
 *   export/     – PDF / PNG / SVG / print-ready pipelines
 *   gallery/    – library, folders, collections, search
 *   hooks/      – shared React hooks (undo, autosave, keyboard)
 *   types/      – shared TypeScript contracts
 *   utils/      – pure helpers (id, sizes, palettes)
 */

export * as ai from "./ai";
export * as templates from "./templates";
export * as polish from "./polish";
export * as hardening from "./hardening";
export * from "./types";


