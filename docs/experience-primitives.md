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
} from "@/components/learning";
```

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

## Adding a new workspace

1. Wrap the route in `<AppShell>`.
2. First child: `<WorkspaceHero title=… context=… fallbackSurface=… />`.
3. Fetch data. While loading, render `<ContextualLoader preset=… />`.
4. If empty, render `<ContextualEmpty …>` with one primary CTA.
5. Below the main content, render `<SmartNextActions />`.
6. If the workspace has learnable units, register them with the Session
   OS via `LearningLauncher` — never build a parallel review loop.

That's it. No new schema, no new provider, no new route conventions.
