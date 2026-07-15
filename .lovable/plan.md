# Raman Quest V2 — Implementation Plan

Massive vision, so I'm proposing a **staged, additive** build on top of the existing engine. Nothing existing is replaced. Each wave ends preview-verified with clean typecheck before the next begins.

## Guiding rules

- Additive only. No breaking changes to `types.ts`, schema, routes, or existing components.
- Reuses existing systems: challenge registry, quest map, Raman coach, scoring, collections, mega quest, recovery quest, themes, adaptation.
- All new AI calls go through `google/gemini-3-flash-preview` via the existing gateway helper. No new models.
- All new tables via additive migrations. No column drops or type changes.
- Motion tokens, COPY.terms, shared primitives (`SectionHeader`, `StatTile`, `ErrorState`, `ThemedEmptyState`) reused everywhere.
- A11y + reduced-motion honoured on every new component.

## Wave A — Quest DNA + AI Quest Director (foundation)

**Purpose:** Every quest has a rich identity; the engine can adapt invisibly using observed signals.

- Extend `QuestBlueprint` metadata (additive fields only): `mission`, `learningObjective`, `prerequisiteConcepts`, `relatedConcepts`, `followUpQuestId`, `ambientStyle`, `coverPromptSeed`.
- `src/lib/quest/dna.ts` — pure derivation of Quest DNA from blueprint + subject theme; fallback deterministic.
- `src/lib/quest/director.ts` — pure observer that consumes `RoomResult[] + user history` and emits `DirectorHints` (reorder suggestion, next-room difficulty nudge, insert review room flag, insert bonus room flag). Consumed by `quest-player.tsx` — silent tuning, no UI churn.
- `src/components/quest/dna/quest-identity-card.tsx` — used on hub + player rail.
- Extend `generator.server.ts` prompt to return the new metadata (with deterministic fallback).

## Wave B — Living Worlds, Reflection, Living Progress, Replay Intelligence

**Purpose:** Emotional layer — the world reacts, Raman reflects, replay is contextual.

- `src/components/quest/world/living-world.tsx` — per-theme SVG scene with mastery-driven states (fog / bloom / activation). Reduced-motion respected; pure CSS. Slots into `QuestMap` header.
- `src/lib/quest/reflection.ts` + `src/components/quest/report/raman-journal.tsx` — Raman writes a 3-sentence learning journal at end of quest, using existing `computeMastery` + `RoomResult[]`; deterministic template with optional AI polish (server fn, cached).
- `src/components/quest/map/living-progress.tsx` — replaces bare % with theme-mapped label ("Artifacts Recovered 7/12").
- Extend existing `replay.ts` with 6 documented modes (Speed, Accuracy, Weak, Hard, Refresh, Exam Sim) — surfaced from `MissionSuccess`.

## Wave C — Adaptive Challenge Composer, Boss Battles v2, Observatory

**Purpose:** Multiple quest modes, memorable bosses, long-term mastery map.

- `src/lib/quest/composer.ts` — pure functions that assemble a quest spec for a chosen mode (Quick Sprint 5m / Focused 15m / Master 30m / Weak Only / PYQ Recovery / Formula Drill / Diagram Drill / Vocab / Timeline / Mixed Revision). Feeds `generateQuestBlueprint`.
- `src/components/quest/hub/mode-picker.tsx` on `/quest` index.
- Boss composition: reuse `BossArena` shell; `composer.ts` guarantees mixed interaction types + reflection room + final applied question.
- `src/routes/_authenticated/quest.observatory.tsx` + `src/components/quest/observatory/star-map.tsx` — mastery-as-constellations view derived from `user_concept_mastery`. Pure SVG, keyboard navigable, static fallback when data sparse.

## Wave D — Daily Learning Journey + Deeper Integration

**Purpose:** Consistent daily loop and cross-surface entry points.

- `src/lib/quest/daily-journey.ts` — derives Morning warm-up / Afternoon mission / Evening refresh from existing learning memory + mastery + time-of-day. No new table; uses `raman_user_memory`.
- `src/components/quest/daily/daily-journey-card.tsx` on `/quest` and `/classroom/index`.
- Entry-point cards on Mock Test review, Classroom chapter, Notes page (small footprint, reuse `AppCard`).
- Weekly Mega Quest: extend existing component with themed weeks (Constitution, Environment, etc.) driven by data file `src/lib/quest/mega-themes.ts`.

## Deferred (documented, not built)

Multiplayer, teacher-hosted quests, national events, live cooperative missions — architecture kept modular (`director.ts` + `composer.ts` are pure) so they can plug in later. Cover-image AI generation deferred until asset budget is approved.

## Verification per wave

- `tsgo` clean
- Preview smoke: `/quest`, `/quest/$id`, `/quest/$id/report`
- No console errors on happy path
- Reduced-motion + keyboard pass on each new surface

## Technical notes

- No changes to existing schema in Waves A–B. Wave C may add one optional index on `quest_attempts(user_id, completed_at)` if Observatory query needs it — migration only if measured.
- All server fns authorized via `requireSupabaseAuth`.
- No new npm packages expected; if any, I'll flag before installing.

**Approve to start with Wave A**, or tell me which waves to drop / reorder.
---

## Status: Waves A–D core shipped

**Delivered (additive, no schema changes):**
- `dna.ts`, `director.ts`, `reflection.ts`, `composer.ts`, `daily-journey.ts`, `mega-themes.ts` — pure libs
- Extended `replay.ts` with Exam Simulation mode
- `QuestIdentityCard`, `RamanJournal`, `LivingProgress`, `LivingWorld`, `ModePicker`, `DailyJourneyCard`, `StarMap`
- New route `/quest/observatory`
- Player rail now shows Living World + Living Progress + Quest Identity
- Mission Success now includes Raman's learning journal
- Quest Hub now leads with Daily Journey, mode picker, Observatory link

Typecheck clean.
