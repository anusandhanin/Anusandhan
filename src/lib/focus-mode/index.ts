/**
 * Universal Focus Mode — public surface.
 *
 * Re-exports the primitive hook/button from `@/components/learning`,
 * the floating universal toggle, and the Deep Focus analytics helpers.
 * All modules should import from here, not from internal paths.
 */
export { useFocusMode, FocusModeButton, FocusMode } from "@/components/learning/focus-mode";
export type {
  DeepFocusSession, DeepFocusStats, FocusModule,
} from "./deep-focus-analytics";
export {
  listSessions, recordSession, computeStats, formatDuration,
  markHeartbeat, clearHeartbeat, reconcileHeartbeat,
  DEEP_FOCUS_MIN_MS,
} from "./deep-focus-analytics";
export { FloatingFocusButton } from "@/components/focus/floating-focus-button";
export { SmartFocusSuggestion, shouldSuggestFocus } from "@/components/focus/smart-focus-suggestion";
export { DeepFocusStatsCard } from "@/components/focus/deep-focus-stats-card";
export { useDeepFocusStats } from "@/hooks/use-deep-focus-stats";
