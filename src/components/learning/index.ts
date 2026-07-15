/**
 * Learning UX primitives — Phase-2/3/7 polish surface.
 * Re-export the small kit of components any screen can drop in to
 * inherit the same hero, empty, loader, concept, and next-action
 * patterns without duplicating logic.
 */
export { ConceptStrengthBadge } from "./concept-strength-badge";
export { ConceptCard } from "./concept-card";
export { SmartNextActions } from "./smart-next-actions";
export { WorkspaceHero, type WorkspaceRecommendation } from "./workspace-hero";
export { ContextualLoader, type LoaderPreset } from "./contextual-loader";
export { ContextualEmpty } from "./contextual-empty";
export {
  LivingHome, LivingHomeHero, TodaysJourney, RamanBriefing, ConceptHighlights,
} from "./living-home";
export { LearningLauncher, type LaunchSource } from "./learning-launcher";
export { LearningHeatmap } from "./learning-heatmap";
export { LearningTimeline } from "./learning-timeline";
export { StartAsSessionButton } from "./start-as-session-button";
export { FocusMode, FocusModeButton, useFocusMode } from "./focus-mode";
