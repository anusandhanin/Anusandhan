# Wave 4 — The Magic Layer

Turns Raman Quest from a linear runner into a memorable adventure. Additive only; no breaking changes to the existing engine, schema, or routes. Ships in three passes so each lands verified before the next.

## Guardrails

- No route changes. No breaking schema changes. Existing `quest_definitions`, `quest_attempts`, `quest_room_results` stay authoritative.
- Reuses V8 primitives (`SectionHeader`, `StatTile`, `TimelineItem`, `ThemedEmptyState`, `ThemedLoader`, `ErrorState`, `MOTION`, `COPY.terms`).
- No new AI model. Reuses `google/gemini-3-flash-preview` behind existing `generateQuestBlueprint`.
- All new mechanics are visual/logical on top of `RoomResult`; they never gate progress with punishment.
- Adaptive difficulty and Raman memory reuse existing `user_concept_mastery` and `raman_user_memory` tables.

## Pass A — Living surface (visual + feel)

Delivers items 1, 2, 9, 10, 16, plus the visual half of 3.

1. **Quest Map** — replace stepper in `quest.$id.tsx` with `<QuestMap />`: vertical trail of node cards (completed ✓, current pulsing, locked fogged, side rooms branched). Pure CSS/SVG, `motion-safe` only. Keyboard: `↑/↓` moves focus, `Enter` opens current room.
2. **Quest Themes** — `src/lib/quest/themes.ts` maps subject → `{ id, label, icon, accentToken, backdropClass }`. Applied to map background, node glow, and header chip. Uses existing accent tokens; no new colors.
3. **Raman inter-room bubble** — `<RamanInterlude />` mounts between rooms, reads last `RoomResult`, uses existing `coach.ts` lines + two new tones (`streak`, `mistake`). Auto-dismisses after 4s or on click.
9. **Chapter Completion Animation** — `<QuestVictory />` overlay: "Knowledge Crystal Restored", theme icon zoom, mastery delta, unlock hint. Replaces plain "Completed" state.
10. **Living Progress** — swap numeric % for `<KnowledgeBar />` (segmented bar + label "Knowledge Restored 63%").
16. **End Report redesign** — rebuild `quest.$id.report.tsx` as a scannable "Mission Success" card (stars, StatTile grid, weak concepts chips, next recommended quest CTA). Keeps existing data queries.

## Pass B — Mechanics (excitement, no punishment)

Delivers items 4, 5, 6, 8, 12, and completes 3.

4. **Combo System** — client-side counter in `quest-state`. Correct submit ⇒ combo++, incorrect ⇒ combo=0. Renders `<ComboFlash />` at ×3/×7/×12. Persisted to `quest_attempts.metadata` (existing jsonb).
5. **Perfect Run** — computed on completion: no hints + 100% first attempt across all rooms ⇒ writes `perfect_run:true` in metadata, unlocks a badge chip in the end report and a Collections entry.
6. **Secret Rooms** — 12% chance after any core room, seeded by attempt id (deterministic per attempt). New room role `"secret"` with 3 flavors: Bonus XP, Historical Fact, Exam Tip. Skippable, additive XP only.
8. **Dynamic Difficulty** — new `src/lib/quest/adaptation.ts`: after each room, adjusts the next room's `challengeHints` (time budget, hint availability, item count within existing payload). Reads accuracy/speed/hint signals from `RoomResult`. Never rewrites AI — just tunes existing payload.
12. **Replay Intelligence** — end report exposes 5 replay CTAs (Speed, Accuracy, Hard Mode, Weak Concepts, Memory Refresh). Each calls existing `generateQuestBlueprint` with a `replayMode` param that biases prompt + adaptation.
3. **Raman completes** — mistake-aware and streak-aware lines wired through `RamanInterlude`.

## Pass C — Personal + collectable (drives return)

Delivers items 7, 11, 13, 14, 15.

7. **Smart Boss Battles** — new `boss-mixed` room role. Composes 1 match + 1 timeline + 1 classification + 3 MCQs into a single room via new `<BossArena />` component that reuses existing challenge components in sequence. Scored as one room.
11. **Collections** — new client page `/quest` "Collections" tab (no new route file — a tab inside `quest.index.tsx`). Reads existing `quest_attempts` to derive badges: Perfect Run, Speed Master (avg < target), No Hint, Accuracy King (≥95%), Revision Hero (3+ recovery quests). Pure derivation, no schema change.
13. **Weekly Mega Quest** — deterministic weekly seed per user; `quest.index.tsx` shows a "This Week's Mega Quest" hero card. Generated on-demand via existing generator with `scope:'weekly'` (multi-chapter prompt). Cached in `raman_user_memory`.
14. **Recovery Quest** — new server fn `generateRecoveryQuest({mockAttemptId})` in `quest.functions.ts`. Reads mistakes from `mistakes` table for that attempt, groups by concept, calls `generateQuestBlueprint` with recovery prompt. Entry point: banner on Mock Test result page ("83 mistakes detected — Generate Recovery Quest") + card in `/quest`.
15. **Raman Memory line** — before quest start, `<RamanContextBubble />` reads `raman_user_memory` and `user_concept_mastery` deltas to produce one line ("Last week you struggled with Electrochemistry. You're much faster today."). Falls back silently when no memory.

## Files (new)

- `src/lib/quest/themes.ts`
- `src/lib/quest/adaptation.ts`
- `src/lib/quest/collections.ts`
- `src/lib/quest/replay.ts`
- `src/components/quest/map/quest-map.tsx`
- `src/components/quest/map/quest-node.tsx`
- `src/components/quest/map/knowledge-bar.tsx`
- `src/components/quest/interlude/raman-interlude.tsx`
- `src/components/quest/interlude/raman-context-bubble.tsx`
- `src/components/quest/mechanics/combo-flash.tsx`
- `src/components/quest/mechanics/secret-room.tsx`
- `src/components/quest/boss/boss-arena.tsx`
- `src/components/quest/victory/quest-victory.tsx`
- `src/components/quest/report/mission-success.tsx`
- `src/components/quest/collections/collections-grid.tsx`
- `src/components/quest/mega/weekly-mega-quest.tsx`
- `src/components/mock-tests/studio/review/recovery-quest-banner.tsx`

## Files (edited)

- `src/lib/quest/types.ts` — add `QuestTheme`, `secret`/`boss-mixed` roles, `ComboState`, `ReplayMode`.
- `src/lib/quest/scoring.ts` — combo + perfect-run computation.
- `src/lib/quest/coach.ts` — streak + mistake tones.
- `src/lib/quest/generator.server.ts` — accept `replayMode`, `scope:'weekly'|'recovery'`, secret injection.
- `src/lib/quest/quest.functions.ts` — `generateRecoveryQuest`, `generateWeeklyMegaQuest`.
- `src/components/quest/quest-player.tsx` — mount Map, Interlude, Combo, Victory, Boss.
- `src/components/quest/challenges/render.tsx` — register `boss-mixed`.
- `src/routes/_authenticated/quest.index.tsx` — Collections tab, Weekly Mega Quest hero.
- `src/routes/_authenticated/quest.$id.tsx` — quest map surface.
- `src/routes/_authenticated/quest.$id.report.tsx` — Mission Success layout.
- Mock review route — Recovery Quest banner.

## Verification per pass

Each pass ends with `tsgo` clean and a Playwright screenshot pass on `/quest`, `/quest/$id`, `/quest/$id/report` to confirm no regressions. Console error budget: zero new errors.

## Explicitly deferred

- Multiplayer / national leaderboards / seasonal events (v1.2).
- Illustrated animated forest/cave art (still v1.1 — Wave 4 uses tokenized theme accents, not bespoke illustration).
- New AI models or vision — reuse existing gateway.
