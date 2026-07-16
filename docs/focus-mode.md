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

## Chrome hiding

The primitive sets `document.body.dataset.focus = "on"` and requests
browser fullscreen. `src/styles.css` hides `[data-app-header]`,
`[data-app-sidebar]`, `[data-app-footer]`, and `[data-mobile-nav]`
when Focus Mode is active.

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
- Only sessions ≥ 5 min count. Interrupted sessions (exited before
  `targetMinutes`) are recorded but not surfaced as "deep focus".

Keyboard: **F** toggles, **Esc** exits.
