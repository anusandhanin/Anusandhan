## Wave 2–4 — Session OS Integration & Learning Intelligence

Additive integration of the existing Session Kernel across the platform. No route removals, no schema changes, no provider swaps, no redesign of existing surfaces. Everything wraps or observes what already ships.

### Scope map (phases → deliverables)

**A. Universal Session Integration** — Add opt-in "Start as Learning Session" entry points on Quiz, Flashcards, Reader Practice, PYQs, Mock Tests, Chapter Practice, Revision, Daily Mission. Each feature only supplies items; `SessionShell` owns progress/confidence/mistakes/adaptation/completion/next-action.

**B. SessionProvider** — New React context (`src/lib/session/session-context.tsx`) wrapping `useSessionController`. Exposes goal, phase, elapsed, XP, mistake clusters, current concept, progress, confidence, recommended action. Mounted inside `SessionShell` so any descendant reads state without prop-drilling. Existing `renderLearn(ctrl)` prop stays as fallback.

**C. Unified `LearningItem` contract** — New `src/lib/session/learning-item.ts` with the canonical interface plus adapters:
- `fromQuizQuestion`, `fromPyqQuestion`, `fromFlashcard`, `fromGeneratedQuestion`, `fromMockQuestion`.
Adapters are pure and additive; existing question types remain untouched.

**D. Test Studio** — New route `/study/test-studio` (does NOT touch existing Mock Studio). Builder UI (count, difficulty, adaptive toggle, types, concept/topic filters, PYQ-only, exam-only, timer, negative marking, review mode, preset save via `user_kv_store`). Launches a session via `SessionShell`.

**E. Learning Heatmap** — `src/components/learning/learning-heatmap.tsx`, states: fresh/learning/stable/weak/critical/mastered. Pure derivation from existing `user_concept_mastery` — no new calc engine. Mounted on Subjects, Chapters, Exam Dashboard, Concept pages, Profile via lightweight embed points.

**F. Learning Timeline** — `src/components/learning/learning-timeline.tsx` reading existing `learning_events`. Chronological, filterable, searchable, clickable. Mounted on dashboard + profile.

**G. Confidence Intelligence** — Extend `mistake-intelligence.ts` + new `confidence-intelligence.ts` to compute the 2×2 (correct/wrong × high/low) and derive Illusion of Competence / False Confidence / Lucky Guess / Low-Confidence Mastery. Surfaced in `SessionComplete` and a small `ConfidenceInsights` panel.

**H. Proactive Raman Coach** — `src/lib/session/coach-signals.ts` (pure) emits nudges from controller state: rushing, repeat concept, long session, break, PYQ-ready, yesterday's mistakes. Rendered by a new `RamanCoachInline` component, rate-limited via `user_kv_store`.

**I. Session Resume** — `src/lib/session/session-persistence.ts`: snapshot controller state (question index, goal, elapsed, scroll, weak concepts, mistakes, confidence) to `user_kv_store` on every phase change; `ContinueWithRaman` reads it and rehydrates.

**J. Smart Completion** — Extend `SessionComplete` with Retention Prediction, Confidence Match, Strongest/Weakest, Review Suggestions, Today's Learning Journey (from timeline), Export Summary (markdown blob), Share Achievement (Web Share API).

**K. Adaptive Difficulty v2** — Extend `adaptive.ts` with signals: confidence, time-per-Q, retries, hint usage, skip rate. Progression Easy→Medium→Wrong→Reinforce→Medium→Hard→PYQ→Exam. Pure, backward-compatible signature via optional args.

**L. Mistake Intelligence v2** — Extend clustering with misconception labels (heuristic + optional AI enrich via existing `google/gemini-3-flash-preview` server fn). Each cluster links to Notes/Flashcards/Mind Map/Raman/Revision through existing routes.

**M. Cross-Feature Intelligence Bus** — `src/lib/session/learning-bus.ts` — thin pub/sub over existing `raman_analytics_events`. Session completion emits `weak_concept_detected` → subscribers in Reader, Flashcards, Mind Map, Revision, Mock react (highlight, promote, schedule). No new tables.

**N. Daily Mission Integration** — Session events increment existing Today's Mission counters via existing `learning_events`. Live progress in `TodaysMission` component.

**O. Achievement Layer** — Map session outcomes to existing achievements/XP events. Add recovery/consistency/mastery/revision/speed/accuracy/persistence recognisers. No streak pressure copy.

**P. Analytics** — Emit missing metrics (question latency, retries, focus time, adaptive changes, next-action acceptance) via existing `raman_analytics_events`. Dedupe with existing emitters.

**Q. Performance** — Lazy-load heavy children in `SessionShell` (charts, mind maps, reports) via `React.lazy` + `Suspense`. Memoize derived state in controller. Verify no rerender storm.

**R. Design** — Reuse existing tokens, motion, spacing, typography. Respect `prefers-reduced-motion`. No visual imitation of external products.

### Files (new)

```
src/lib/session/
  session-context.tsx          # B
  learning-item.ts             # C
  adapters/{quiz,pyq,flashcard,generated,mock}.ts  # C
  confidence-intelligence.ts   # G
  coach-signals.ts             # H
  session-persistence.ts       # I
  learning-bus.ts              # M
  retention.ts                 # J

src/components/session/
  raman-coach-inline.tsx       # H
  confidence-insights.tsx      # G
  session-export.tsx           # J

src/components/learning/
  learning-heatmap.tsx         # E
  learning-timeline.tsx        # F
  start-as-session-button.tsx  # A (universal opt-in CTA)

src/routes/_authenticated/
  study.test-studio.tsx        # D
  study.test-studio.run.$id.tsx
  study.test-studio.review.$id.tsx
```

### Files (edited, additive only)

- `src/components/session/session-shell.tsx` — wrap children in `SessionProvider`, lazy-load heavy panes, mount `RamanCoachInline`, persist snapshots.
- `src/components/session/session-complete.tsx` — add J panels.
- `src/lib/session/adaptive.ts` — K signals (optional args).
- `src/lib/session/mistake-intelligence.ts` — L labels.
- `src/lib/session/session-controller.ts` — expose persistence hooks, latency/retry tracking, memoization.
- Existing feature entry points (Quiz, Flashcards, Reader, PYQ, Mock, Chapter Practice, Revision, Daily Mission) — add `<StartAsSessionButton items={…} scope={…} />` alongside existing CTAs. Zero removal of current flows.
- Dashboard / Subjects / Chapters / Exam Dashboard / Profile — mount `<LearningHeatmap>` + `<LearningTimeline>` in existing slots.

### Guardrails

- No edits to `src/integrations/supabase/*`, `src/routeTree.gen.ts`, `.env`, `supabase/config.toml`.
- No new tables. Reuse: `learning_sessions`, `learning_events`, `mistakes`, `answer_confidence`, `user_concept_mastery`, `concept_edges`, `raman_user_memory`, `raman_analytics_events`, `user_streaks`, `xp_events`, `user_kv_store`.
- All AI via existing Lovable AI Gateway + `google/gemini-3-flash-preview`; no new provider.
- All new UI behind opt-in CTAs or feature flags in `user_kv_store`; existing routes render identically when the flag is off.
- Typecheck (`tsgo`) must stay clean; no runtime errors on happy path.

### Explicitly deferred

Multiplayer, teacher hosting, offline mode, native mobile widgets, voice Raman, cross-device handoff. Architecture leaves seams (bus, provider, item contract) so these slot in later.

### Execution order

1. C (LearningItem) → B (Provider) → refactor SessionShell to use both.
2. K, L, G extensions (pure logic, no UI churn).
3. I persistence + resume, H coach signals.
4. A universal CTAs across features.
5. D Test Studio.
6. E Heatmap, F Timeline, N Daily Mission wiring.
7. J Smart Completion, M Bus, O Achievements, P Analytics.
8. Q perf pass + R design/a11y audit + `tsgo`.

Approve to proceed, or tell me which phases to drop / reorder and I'll revise.
