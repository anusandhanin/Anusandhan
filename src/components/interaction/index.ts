/**
 * Interaction System — shared behaviours.
 *
 * These primitives implement the platform-wide interaction language
 * documented in `docs/interaction-system.md`. Pair with the motion
 * tokens in `src/lib/motion-system.ts` and the `.motion-fx-*`
 * utilities in `src/styles.css`. All primitives honor
 * `prefers-reduced-motion`.
 */
export { RouteFade } from "./route-fade";
export { FadeImage, type FadeImageProps } from "./fade-image";
export { StreamingText } from "./streaming-text";
