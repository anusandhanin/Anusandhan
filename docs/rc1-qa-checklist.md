# RC1 QA Checklist

Run before every RC build. Manual, opinionated, ~30 min.

## Stability

- [ ] `bunx tsgo --noEmit` — zero errors.
- [ ] `bun run lint` — zero errors, no new warnings.
- [ ] Load the app in Chrome + Safari + Firefox — no console errors
      on Dashboard, Reader, Quiz, Flashcards.
- [ ] Trigger a route error deliberately (e.g. bad ID) — error
      boundary catches; retry button reruns the loader.
- [ ] Kill network for 5s during a session — UI degrades gracefully
      (loader / retry, no crash).

## Performance (perceived, not measured)

- [ ] Cold-load `/dashboard` on throttled 4G < 3s to first
      meaningful paint.
- [ ] Session start (`LearningLauncher` click → SessionController
      `active`) < 500ms.
- [ ] Reader scroll stays at 60fps with a 20-section note.
- [ ] Large flashcard deck (100 cards) renders one card at a time
      without jank.
- [ ] Bundle report inspected — no `admin.*` chunk in the student
      entry chunk.

## Accessibility

- [ ] Tab through Dashboard end-to-end using keyboard only — every
      interactive element reachable, focus visible.
- [ ] Screen reader (VoiceOver / NVDA) announces WorkspaceHero title
      and Recommended next step.
- [ ] Focus order in Reader viewer is logical (header → body →
      floating controls).
- [ ] Color contrast on `.text-muted-foreground` over `.bg-card`
      passes WCAG AA (light + dark).
- [ ] `prefers-reduced-motion: reduce` disables `animate-fade-in`,
      `animate-fade-up`, hero card hover scale.
- [ ] Every icon-only button has an `aria-label`.
- [ ] Primary CTAs meet 44×44 touch target on iPhone SE viewport.

## UX

- [ ] Every route: exactly one dominant CTA in view on first paint.
- [ ] Every loading state uses `ContextualLoader` (or is a
      documented `ContentSkeleton`).
- [ ] Every empty state has a primary CTA that launches an existing
      workflow.
- [ ] Every recommendation renders the four beats: eyebrow +
      headline + `Because…` + ETA + Start.
- [ ] No student-facing string uses "AI", "Smart", "Magic",
      "AI-powered", "Boost" in the primitives kit.

## Learning journeys

- [ ] Sign-in → land on Dashboard → click LivingHome CTA → session
      starts.
- [ ] Complete a session → SessionComplete shows SmartNextActions
      with 3 cards, each carrying a `Because…` line.
- [ ] Close the tab mid-session → reopen → resume works.
- [ ] Reader → Quiz transition works from a checkpoint.
- [ ] Quiz → Flashcards transition works from SessionComplete.

## Telemetry

- [ ] Every event in `docs/rc1-instrumentation.md` fires at least
      once during the QA pass.
- [ ] No event fires with `userId = undefined`.
- [ ] No PII in `meta` payloads.

## Docs

- [ ] `docs/rc1-changelog.md` has an entry for anything new since
      the last RC.
- [ ] `docs/rc1-known-issues.md` reflects reality.
- [ ] `docs/rc1-product-metrics.md` shows current values for the
      most recent week.

If any box is unchecked, the build is not RC-quality. Fix or defer,
then re-run.
