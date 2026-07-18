# Flashcards V5 — Invisible Excellence

Feature-complete surfaces get subtler, calmer, and more personal. V5
adds no new pages, no new persistent controls. It adds an intelligence
+ motion layer under `src/lib/flashcards/v5/` and two drop-in
primitives under `src/components/flashcards/canonical/`.

## Layer

| Module | Purpose |
|---|---|
| `motion.ts`      | Shared `EASE`, `DURATION`, `SPRING`, `withReducedMotion` — one motion language. |
| `progressive.ts` | `deriveReveal()` — engagement tiers control what surfaces appear when. |
| `predictive.ts`  | `derivePredictiveHint()` — one short, genuine observation per card. |
| `heatmap.ts`     | `buildHeatmap()` — Strong / Fading / Weak buckets, no charts. |
| `continuity.ts`  | Parse / remember / forget origin (`classroom`, `concept`, `quiz`, `raman`, `mock`). |
| `next-action.ts` | `chooseNextAction()` — one recommendation, priority-ordered. |
| `emotion.ts`     | `deriveEmotion()` — genuine milestone messages. |
| `preload.ts`     | LRU cache + `primeUpcoming()` for Raman explanations. |

All modules are pure. No React, no I/O, no side effects other than
`preload.ts`'s in-memory cache and `continuity.ts`'s sessionStorage.

## Primitives

- `<MemoryHeatmapCard heatmap onReview>` — three tap targets, no chart,
  starts a targeted review immediately. Slice is a real `<button>` with
  an aria-label. Softly animated; disabled slices explain themselves.
- `<NextActionCard action onGo>` — exactly ONE CTA on the reflection
  surface. Never two. Chosen by `chooseNextAction()`.

## Adoption plan (per-surface, non-blocking)

The V4 review flow keeps working unchanged. Consumers can adopt V5
pieces one at a time:

1. **`home.tsx`** — call `buildHeatmap(all, schedulerRows)` and drop
   `<MemoryHeatmapCard>` above "Continue" when `deriveReveal().heatmap`
   is true. Wire `onReview(bucket)` to launch a filtered session.
2. **`home.tsx`** — read `parseOriginFromSearch(Route.useSearch())` on
   mount, `rememberOrigin(o)`, and pass it to `chooseNextAction()`.
3. **`review-session.tsx`** — replace inline reveal booleans with
   `deriveReveal()`. Show `<RamanCardActions>` only when the flag is on.
4. **`review-session.tsx`** — after each rating, call
   `primeUpcoming(queue.map(c=>c.id), index, loader)` where `loader`
   returns the Raman explanation for a card id. Use
   `readCachedExplanation(id)` in the actions row for instant reveal.
5. **`review-session.tsx` / `SessionComplete`** — render
   `<NextActionCard action={chooseNextAction(stats, origin)} />` as the
   sole primary button. Drop the "Back to Flashcards" secondary.
6. **`review-session.tsx`** — surface `deriveEmotion(...)` as one short
   toast (or inline caption) per session milestone, never stacked.
7. **`review-session.tsx`** — replace hardcoded `[0.16,1,0.3,1]` /
   `duration: 550` with `EASE.out` / `DURATION.card` from `motion.ts`.

Each step is independent. None removes a working surface.

## Rules the layer encodes

- **Reveal, never drop:** confidence buttons appear after the flip;
  Raman appears after the first rating; live insights after three;
  reflection after completion.
- **One CTA on the end screen.** Never two.
- **Predictive hints are optional and priority-ordered.** At most one
  per card, chosen in order: repeated forgetting → recovery → long
  retention → exam recency → co-occurrence.
- **Memory heatmap has three buckets — no fourth.** No percentages
  unless the slice is focused.
- **Reduced motion collapses duration to 0.** No layout stripping.
- **Origin round-trips through sessionStorage.** A refresh mid-session
  doesn't strand the student.

## Non-goals (V5 will not do these)

- No new routes.
- No new persistent controls in the header, footer, or sidebar.
- No charts (only buckets).
- No mandatory hints — silence is fine.
- No auto-navigation on session end — the student always chooses.
