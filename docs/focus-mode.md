# Universal Focus Mode

Every learning module composes the same primitive: `useFocusMode` from
`@/components/learning/focus-mode` (re-exported by `@/lib/focus-mode`).
Modules never fork the primitive — they add module-specific chrome
inside their own component tree.

## Drop-in usage

```tsx
import { FloatingFocusButton } from "@/lib/focus-mode";

export default function MyModule() {
  return (
    <>
      <FloatingFocusButton module="quiz" targetMinutes={20} />
      {/* existing UI */}
    </>
  );
}
```

- `module` — `"quiz" | "mock" | "tutor" | "notes" | "flashcards"
  | "mindmap" | "pdf" | "revision" | "pomodoro" | "reader" | "generic"`
- `targetMinutes` — used to flag interrupted sessions in analytics.

## Focus Engine v2 (declarative)

For richer modules, compose `useFocusEngine` — it wraps the primitive
and layers profiles, preferences, notification queueing, resume
snapshots and lifecycle events. **The v1 primitive is untouched and
still works everywhere.**

```tsx
import { useFocusEngine, FocusCompletionSummary, FocusNotificationSummary } from "@/lib/focus-mode";

const engine = useFocusEngine({
  module: "quiz",
  profile: "exam",          // reading | exam | canvas | chat | flashcards | video | presentation | coding | generic
  respectAutoEnter: true,   // honour focusPreferences.setAutoEnter(module, true)
  captureResume: () => ({ route: location.pathname, scrollY: window.scrollY, cursor: { questionId } }),
});

return (
  <>
    {engine.countdown != null && <div>Starting Focus Mode in {engine.countdown}…</div>}
    {/* module content */}
    <FocusNotificationSummary items={engine.drained} onDismiss={engine.clearDrained} />
  </>
);
```

### Profiles

Profiles are pure data (`registerFocusProfile`) and describe visible
chrome, allowed floating tools, toolbar placement, content width,
typography scale, notification policy and default shortcut set.
See `src/lib/focus-mode/focus-profiles.ts` for the built-in set.

### Preferences

`focusPreferences.setAutoEnter("notes", true)` makes Notes always start
in Focus Mode. Preferences are local-first, synced to
`user_kv_store` under `namespace = "focus"`, `key = "focus.prefs.v1"`
when a session is available.

### Notification queue

While Focus Mode is active, non-urgent notifications should call
`focusNotificationQueue.enqueue(...)` instead of firing a toast. On
exit the engine drains the queue and hands it back so a
`FocusNotificationSummary` can render the "You have N updates" banner.

### Resume

`captureResume` runs every 15 s and on `visibilitychange`. On next mount
render `<FocusResumePrompt />` to offer recovery from crash/refresh.

### Lifecycle events

`onFocusEvent("focus:enter" | "focus:exit" | "focus:pause" | "focus:resume" | "focus:complete" | "focus:interrupted", handler)`.
Mirrored onto `window` as `anusandhan:focus:*` custom events.

### Shortcuts

`focusShortcuts.register({ combo, scope, action, description })`.
Scopes are registered per profile (`shortcutSet`) plus `"global"`.
`?` opens the `FocusShortcutsHelp` overlay.

## Chrome hiding

The primitive sets `document.body.dataset.focus = "on"`, and the engine
adds `document.body.dataset.focusProfile = "<profileId>"`. `src/styles.css`
uses both to hide `[data-app-header]`, `[data-app-sidebar]`,
`[data-app-footer]`, `[data-mobile-nav]`, `[data-focus-hide]` and (per
profile) `[data-recommendations]`.

## Smart suggestions

```tsx
import { SmartFocusSuggestion, shouldSuggestFocus } from "@/lib/focus-mode";

{shouldSuggestFocus({ isExam: true }) && (
  <SmartFocusSuggestion module="mock" message="This mock test is 3 hours long. Enter Focus Mode?" />
)}
```

## Deep Focus analytics

- `useDeepFocusStats()` — reactive aggregates (today / week / month /
  longest / streak / session count).
- `<DeepFocusStatsCard />` — ready-to-render summary tile.
- `<FocusSessionTimeline />` — filterable study diary.
- `computeExtendedStats()` — average session, best day, longest daily
  streak, most-focused module, completion rate, preferred time of day,
  weekly heatmap, monthly trend, module distribution.

Only sessions ≥ 5 min count as "deep focus". Interrupted sessions
(exited before `targetMinutes`) are recorded but not surfaced.

## Session goals

`focusSessionGoals.set({ module, unit, target, label, estimatedMinutes })`
before entering. `focusSessionGoals.report(progress)` from the module.
The engine snapshots the goal on `focus:complete` /
`focus:interrupted`.

## Settings

Every option is exposed on `/settings/focus`. The route also renders
the Deep Focus stats card and Focus history.

## Developer checklist

Every future learning module MUST:

1. Declare a `profile` when composing `useFocusEngine`.
2. Render `FloatingFocusButton` (or reuse the engine's `toggle`).
3. Feed the notification queue instead of firing raw toasts.
4. Provide a `captureResume` producer where possible.
5. Register profile-scoped shortcuts via `focusShortcuts.register`.
6. Never implement its own fullscreen logic.

Keyboard: **F** toggles, **Esc** exits, **?** opens shortcut help.
