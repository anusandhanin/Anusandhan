# RC7 — Experience Layer & Workflow Completion

RC7 is not a migration release. It is an **audit + targeted refinement** pass focused on end-to-end learning journeys. To keep scope shippable and reviewable, I'll structure it as **one audit document + six focused improvement passes**, each with concrete, bounded changes.

## Approach

Rather than sweeping every route, I will:
1. Produce a written **Workflow Audit** at `docs/rc7-experience-audit.md` covering all six experiences with a friction report and intentional exceptions.
2. Land **targeted improvements** in the seams *between* pages — the places friction actually lives — using primitives that already exist (WorkspaceHistory, ExperienceHistory, context-bus, mission engine, completion-screen, etc.).
3. Add a small **shared continuity layer** (`src/lib/rc7/continuity.ts`) that unifies "where was I / what's next" across Classroom, Raman, Exam Hub, Mock, and Revision, so return-visits feel effortless without rewriting each workspace.

## Deliverables

### 1. Workflow Audit — `docs/rc7-experience-audit.md`
For each of the 6 experiences:
- Journey map (as shipped today)
- Friction points found
- Fixes applied in this release
- Intentional exceptions (custom workspace shells) with rationale

### 2. Shared Continuity Layer — `src/lib/rc7/`
- `continuity.ts` — single "resume" record per user: `{ lastChapter, lastConversation, lastMock, lastReaderPos, lastStudio, updatedAt }`. Wraps existing workspace/experience history stores; does not duplicate them.
- `next-step.ts` — deterministic "what should I do next?" resolver consuming mission engine + continuity + readiness signals.
- `completion.ts` — shared vocabulary for satisfying endings ("Chapter finished", "Mock completed", "Raman remembered this") — replaces generic "Success/Done" strings.
- `index.ts` — public surface.

### 3. Home → Continuity Wiring
- HeroCard's primary CTA reads from `next-step.ts` instead of hard-coded Mission.
- CompanionSurface "Continue" row hydrates from `continuity.ts` (chapter, mock, or conversation — whichever is freshest).

### 4. Transition Polish (targeted)
- Classroom → Raman: preserve chapter context via existing context-bus (verify wiring, add fallback).
- Mock → Review → Revision: single "Next" CTA using `next-step.ts` on mock completion screen.
- Studio → Classroom: "Send to Classroom" action already exists in some studios — standardize label + toast copy via `completion.ts`.

### 5. Completion State Vocabulary
- Sweep `session-complete.tsx`, `completion-screen.tsx`, `focus-completion-summary.tsx`, mock results screen, and revision completion for generic "Success/Done/Completed" — replace with `completion.ts` phrasing.

### 6. Error Recovery Baseline
- Confirm every workflow endpoint uses `error-boundary.tsx` / `error-state.tsx` with "what happened / what was saved / what to do next" copy. Fix the top 3 offenders identified in audit.

### 7. Navigation Sanity
- Verify Raman FAB, mobile bottom nav, and desktop breadcrumbs never lose the current chapter/conversation on route change. Fix any gaps found.

## Explicitly Out of Scope (this release)

- Rewriting Reader, PDF Workspace, Mock Runtime, Quiz Runtime, PYQ Runtime, Whiteboard, Knowledge Graph, Raman Command Center — these are the **documented intentional exceptions** (immersion > canvas).
- Performance benchmarking beyond what's already instrumented via `telemetry.ts`.
- Full a11y re-audit (already done in RC5); this pass only fixes issues surfaced by the workflow walkthroughs.
- Mobile redesign — verify existing responsive behavior on the six journeys; fix breakages, not aesthetics.

## Acceptance

- `docs/rc7-experience-audit.md` documents all 6 journeys, friction found, and fixes shipped.
- `src/lib/rc7/*` compiles, is covered by types, and is consumed by Home + Mock completion.
- Completion vocabulary standardized across the five completion surfaces listed.
- Typecheck + lint clean.
- No route file added or removed; no visual-language regressions.

## Technical Notes

- Continuity persistence reuses `cloud-kv` (same pattern as `workspace-persistence.ts`) — no new storage layer.
- `next-step.ts` is deterministic and side-effect-free so it can run in loaders, SSR, and unit tests without mocks.
- `completion.ts` exports a small enum + copy map; components import strings, not free-form text.
- No changes to `eslint.config.js` allow-list — RC7 doesn't migrate routes.

After you approve, I'll ship this in one pass and report back with the audit doc + friction report inline.
