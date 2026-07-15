# Anusandhan Experience Primitives (v1.0)

Every workspace in Anusandhan is composed from the same small kit of
primitives so students only ever learn the layout once. Do **not**
invent new heroes, loaders, or empty states — reuse these.

Import from a single barrel:

```ts
import {
  WorkspaceHero,
  ContextualLoader,
  ContextualEmpty,
  SmartNextActions,
  ConceptCard,
  ConceptStrengthBadge,
  LearningLauncher,
  LivingHome,
  FocusMode,
} from "@/components/learning";
```

## Focus Mode (universal, opt-in)

Every learning module — Quiz, Mock, Reader, Notes, Flashcards, Mind
Maps, PDF, Pomodoro, AI Tutor — mounts the same `<FocusMode />` toggle
in its top-right. There is **one** primitive; modules do not build
their own fullscreen behaviour.

```tsx
import { FocusMode } from "@/components/learning";

// icon-only ⛶ button; wire it into your module header:
<FocusMode />
```

What it does:

- Requests native browser fullscreen (browser hides its own chrome).
- Sets `document.body.dataset.focus = "on"`, which a single CSS rule
  in `src/styles.css` uses to hide `[data-app-header]`,
  `[data-app-footer]`, `[data-app-sidebar]`, `[data-mobile-nav]`,
  and to remove `[data-app-main]` padding.
- Keyboard: **F** to enter/exit, **Esc** to exit. Ignores input when
  the user is typing.
- Accessible: `aria-pressed`, visible focus ring, labelled title.
- Respects `prefers-reduced-motion` (no animated transitions).

Rules:

- Never build a second fullscreen mechanism.
- Never hide the FocusMode toggle inside Focus Mode — the student
  must always be able to exit.
- Do not add module-specific chrome hiding to `styles.css`. If a
  module has custom chrome, tag it with one of the four
  `data-app-*` attributes above.
- Per-module chrome customisation (Quiz-only palette, Mock-test
  question palette, Deep Focus analytics, Raman "enter Focus Mode?"
  suggestions) is deferred — see
  `docs/rc1-future-roadmap.md#focus-mode`.

Reference wiring: `src/routes/_authenticated/flashcards.tsx`.


## The canonical workspace shape

```
WorkspaceHero          ← title, context, Raman's recommended next step, primary CTA
   ↓
Primary Content        ← the actual list / player / reader
   ↓
SmartNextActions       ← 3 graph-driven cards: what to do after this
   ↓
Supporting Panels      ← optional: heatmap, timeline, concept highlights
```

Reference implementations:

- `src/routes/_authenticated/quizzes.tsx`
- `src/routes/_authenticated/flashcards.tsx`
- `src/routes/_authenticated/read.index.tsx`
- `src/routes/_authenticated/dashboard.tsx` (LivingHome)

## Rules

- **One primary CTA per workspace.** Everything else is secondary.
- **No custom spinners.** Use `<ContextualLoader preset="…" />`.
- **No dead-end empty states.** Use `<ContextualEmpty>` — it must answer
  *what should I do next?*
- **No new recommendation engines.** Read from `useLearningGraph()` /
  `recommend()`; render via `SmartNextActions` or `ConceptCard`.
- **No new Raman voice.** Reason strings come from the Learning Graph.
  Copy stays: *supportive, concise, evidence-based, no hype*.
- **Motion**: use only existing tokens (`animate-fade-in`,
  `animate-fade-up`, `animate-pulse`). Respect `motion-reduce:`.
- **Color**: only semantic tokens (`bg-card`, `text-foreground`,
  `text-primary`, `bg-muted`). Never hardcoded `#…` or `text-white`.

## Recommendation language (Phase 4)

Always the same four beats — enforced by `WorkspaceHero` /
`SmartNextActions` / `ConceptCard`:

1. **Recommended next step** (eyebrow)
2. Concept / action headline
3. **Because…** (Raman's reason, from the graph)
4. **Estimated time** + **Start**

Never say *Amazing*, *Smart*, *Magic*, *AI-powered*, *Boost*.
Say what the student did or what they'll gain.

## Canonical hero configurations (RC1)

`WorkspaceHero` supports three configurations. Anything outside these
three should be discussed in review — not shipped.

**A. Library hero** — a page that lists items to pick from.
Example: `quizzes`, `flashcards`, `read.index`, `pyqs`, `mock-tests`.

```tsx
<WorkspaceHero
  title="Quizzes"
  context="Timed practice with adaptive difficulty."
  fallbackSurface="quiz"
  primaryLabel="Generate a quiz"
  onPrimary={() => navigate({ to: "/ai/quiz-generator" })}
/>
```

**B. Player hero** — a page that resumes or starts one activity.
Example: `read.$noteId`, `quiz.$id`, `revision-pack.$id`.

```tsx
<WorkspaceHero
  title={note.title}
  context={`${note.subject} · ${note.reading_time_minutes} min`}
  recommendation={{
    headline: "Resume from your last checkpoint",
    reason: "You paused mid-section",
    estMinutes: remainingMin,
  }}
  primaryLabel="Continue reading"
  onPrimary={resume}
  secondaryLabel="Restart"
  onSecondary={restart}
/>
```

**C. Story hero** — a page that shows a personal picture.
Example: `dashboard` (via `LivingHomeHero`), `profile`.

```tsx
<WorkspaceHero
  title={`Welcome back, ${firstName}`}
  context="Here's where you are in your journey."
  aside={<StreakRing days={streak} />}
/>
```

Never render two heroes on one page. If the design needs two
recommendations, use one hero + one `SmartNextActions` strip.

## Loader presets (RC1)

`ContextualLoader` ships with 9 presets — every wait uses one.
No new presets without adding them to the preset map first.

| Preset            | Use when…                                            |
| ----------------- | ---------------------------------------------------- |
| `session`         | Session OS is warming up                             |
| `concepts`        | Fetching related concepts from the graph             |
| `journey`         | Building today's plan                                |
| `progress`        | Reading heatmap / timeline / mastery                 |
| `recommendations` | `recommend()` is being called                        |
| `reader`          | Opening a note in the reading workspace              |
| `flashcards`      | Ordering a deck                                      |
| `quiz`            | Adapting difficulty for a run                        |
| `generic`         | Anything else that will resolve in < 2 s             |

If a wait needs structural placeholders (Reader body, Mock review),
promote to a documented `<ContentSkeleton>` primitive — do not
inline `animate-pulse` divs.

## Empty state rules (RC1)

Every `ContextualEmpty` MUST have a `primary` action, and the action
MUST launch an existing workflow (never a route that says "coming
soon"). Screens where "there's genuinely nothing to do" (e.g.
`certificates` before any are earned) still get a CTA that surfaces
_how to earn one_.

## Adding a new workspace

1. Wrap the route in `<AppShell>`.
2. First child: `<WorkspaceHero title=… context=… fallbackSurface=… />`.
3. Fetch data. While loading, render `<ContextualLoader preset=… />`.
4. If empty, render `<ContextualEmpty …>` with one primary CTA.
5. Below the main content, render `<SmartNextActions />`.
6. If the workspace has learnable units, register them with the Session
   OS via `LearningLauncher` — never build a parallel review loop.

That's it. No new schema, no new provider, no new route conventions.

