/**
 * Universal Focus Mode — public surface (v2).
 *
 * Re-exports the primitive hook/button from `@/components/learning`,
 * the floating universal toggle, the Deep Focus analytics helpers,
 * and the Focus Engine v2 layer (profiles, preferences, notification
 * queue, resume, lifecycle events, extended analytics, session goals
 * and shortcut registry). All modules should import from here — not
 * from internal paths — so the internal layout stays free to move.
 */
export { useFocusMode, FocusModeButton, FocusMode } from "@/components/learning/focus-mode";

export type { DeepFocusSession, DeepFocusStats, FocusModule } from "./deep-focus-analytics";
export {
  listSessions, recordSession, computeStats, formatDuration,
  markHeartbeat, clearHeartbeat, reconcileHeartbeat, DEEP_FOCUS_MIN_MS,
} from "./deep-focus-analytics";

export { FloatingFocusButton } from "@/components/focus/floating-focus-button";
export { SmartFocusSuggestion, shouldSuggestFocus } from "@/components/focus/smart-focus-suggestion";
export { DeepFocusStatsCard } from "@/components/focus/deep-focus-stats-card";
export { useDeepFocusStats } from "@/hooks/use-deep-focus-stats";

/* ---------------------------- Focus Engine v2 ---------------------------- */
export {
  registerFocusProfile, getFocusProfile, listFocusProfiles,
  type FocusProfile, type FocusProfileId, type NotificationPolicy,
} from "./focus-profiles";
export { focusPreferences, hydrateFocusPreferences } from "./focus-preferences";
export type { _FocusPreferences as FocusPreferences } from "./focus-preferences";
export {
  focusNotificationQueue,
  type QueuedNotification, type QueuedKind,
} from "./focus-notification-queue";
export { focusResume, type FocusResumeSnapshot } from "./focus-resume";
export {
  focusLifecycle, onFocusEvent, emitFocusEvent,
  type FocusLifecycleEvent, type FocusLifecyclePayload,
} from "./focus-lifecycle";
export { focusShortcuts, type FocusShortcut } from "./focus-shortcuts";
export {
  focusSessionGoals, type FocusSessionGoal, type GoalUnit,
} from "./focus-session-goals";
export { computeExtendedStats, type ExtendedFocusStats, type TimeOfDay } from "./focus-analytics-extra";
export { useFocusEngine, type UseFocusEngineOptions, type UseFocusEngineResult } from "./use-focus-engine";

/* Components */
export { FocusCompletionSummary } from "@/components/focus/focus-completion-summary";
export { FocusNotificationSummary } from "@/components/focus/focus-notification-summary";
export { FocusResumePrompt } from "@/components/focus/focus-resume-prompt";
export { FocusSessionTimeline } from "@/components/focus/focus-session-timeline";
export { FocusShortcutsHelp } from "@/components/focus/focus-shortcuts-help";
