# Anusandhan Visual Language RC2 — Rollout Plan

Phases 1 (tokens/primitives) and 2 (Dashboard reference) are already shipped in `src/components/canvas/*` and `src/styles.css`. RC2 is about propagating that DNA across the remaining authenticated surfaces — no new primitives, no per-page reinvention.

## Ground rules (apply to every phase)

- Compose only from `@/components/canvas` — `PageCanvas`, `PageHero`, `Section`, `Surface`, `ActionCard`, `PrimaryButton`, `GhostButton`, `Eyebrow`, `Chip`, `SoftDivider`, `EmptyState`, `Display`/`Heading`/`Body`/`Caption`.
- Ban on authenticated chrome: `@/components/ui/card`, hand-rolled borders/shadows, `bg-background`/`bg-card`, hex/tw color literals, ad-hoc heading sizes, AI-marketing words (Smart / AI-Powered / Adaptive / Recommended).
- One `PrimaryButton` per screen. Everything else `GhostButton` or plain link.
- Motion ≤ 250ms, fade/scale/slide only, respect `prefers-reduced-motion`.
- Story order per page: Hero → Primary workspace → Supporting context → History → Reflection → Analytics.
- No new features, no logic changes — chrome/composition only.

## Phase 3 — Classroom (next turn)

Files: `src/routes/_authenticated/classroom.*`, `src/components/classroom/**`.

- Wrap the classroom shell + chapter view in `PageCanvas` + `PageHero` (eyebrow = subject, title = chapter, one `PrimaryButton` = "Continue reading").
- Collapse the current tool grid (`quick-actions-panel`, `resources-panel`, `analytics-panel`, `achievements-panel`) into `Section` blocks — lesson content dominates; panels become supporting sections beneath, not sidebars.
- Replace `Card`/border wrappers in `continue-learning-card`, `study-context-header`, `living-background` with `Surface`; use `ActionCard` only for the single "resume lesson" surface.
- Verify: `rg` for banned tokens in `src/components/classroom` and `src/routes/_authenticated/classroom*`; Playwright screenshot at 1280px.

## Phase 4 — Exam Hub

Files: `src/routes/exam-hub.tsx`, `src/components/exam-hub/**`, `src/components/exam/exam-context-bridge.tsx`.

Reading order: Exam → Readiness → Next milestone → Roadmap → Weak areas → Upcoming mock → Progress. Charts move below the fold as supporting `Section`s. Hero = exam + readiness line + one `PrimaryButton` ("Start today's prep").

## Phase 5 — Raman (mentor surfaces beyond dashboard)

Files: `src/routes/_authenticated/raman.tutor.tsx`, `raman.mentor.tsx`, `raman.planner.tsx`, `raman.insights.tsx`, `raman.$.tsx`; `src/components/raman/context-panel.tsx`, `src/components/raman/suggested-actions.tsx`, `src/components/raman-everywhere/**`.

Conversation dominates: transcript is the workspace, context/actions become quiet `Surface`s. Strip AI branding chrome. Keep tab bar already migrated in `raman.tsx` shell.

## Phase 6 — Profile

Files: `src/routes/_authenticated/` profile-adjacent (`achievements.tsx`, `billing.tsx`, `changelog.tsx`), `src/components/profile/**`.

Order: Learning Journey → Achievements → Mastery → Reflection → Settings. Settings recedes to a small final `Section`. `ambient-atmosphere` / `living-activity-ticker` re-skinned to canvas surfaces.

## Phase 7 — Everything else, one page per turn

Library, Notes, Flashcards, Mock Studio, Resources, Analytics, Settings. Each turn: pick one route, replace chrome with canvas primitives, verify with `rg` + a screenshot. No new components introduced.

## Verification harness (run after every phase)

```
rg -n "from \"@/components/ui/card\"|bg-card|bg-background|border-border|shadow-\[|shadow-lg|shadow-xl|#[0-9a-fA-F]{3,8}" src/components/<area> src/routes/<area>
```
Plus a Playwright screenshot of the migrated route and the Home page side-by-side, and `tsgo --noEmit`.

## Technical notes

- Do not touch `src/integrations/supabase/*`, `src/routeTree.gen.ts`, `.env`, `supabase/config.toml`.
- Do not add new tokens to `src/styles.css` unless a phase surfaces a gap; if it does, promote the token before using it in a page.
- Loaders/data hooks stay untouched — this is chrome/composition only.

Confirm and I'll start Phase 3 (Classroom) in the next turn.
