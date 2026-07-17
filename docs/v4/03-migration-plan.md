# V4 — Migration Plan

Zero-loss migration in six phases. Each phase is independently shippable; the app is fully functional after every phase.

## Phase 0 — Foundations (docs only, no UI change) ✅ this PR

- `docs/v4/00-master.md`, `01-capability-registry.md`, `02-navigation-audit.md`, `03-migration-plan.md`.
- No code changes. Approval gate before Phase 1.

## Phase 1 — Populate the registry

Goal: every capability in `01-capability-registry.md` has a `LearningCapability` descriptor registered via `bootstrapLearningCapabilityRegistry`.

- Add adapter files under `src/lib/learning-capabilities/adapters/` — one per capability id, mirroring the existing `mock-tests.ts` pattern.
- Wire them into `adapters/index.ts` so `import "@/lib/learning-capabilities"` self-bootstraps.
- Each adapter provides `id · title · workspace · entryPoints · searchIntents · launch` at minimum; `recommend` and `analytics` are added incrementally.
- **No route changes.** Existing pages keep working. Registry is now the source of truth even though surfaces still hand-render menus.

Acceptance: `learningCapabilityRegistry.list().length >= 39`; unit test asserts every capability id in this document is present.

## Phase 2 — Aliases (redirect-only)

Goal: every legacy duplicate route becomes a redirect to its owner route, so bookmarks and external links keep working.

- Convert each row in the "To be merged → alias" table of `02-navigation-audit.md` into a route file that renders `<Navigate to={ownerRoute} replace />` and preserves query/params.
- Do not remove the target owner routes; do not delete component code — imports move with the alias.
- Add a telemetry event `route.aliased` so we can watch adoption before eventual removal.

Acceptance: hitting any legacy URL lands on the owner surface with equivalent context.

## Phase 3 — Universal Search + Home discovery

Goal: the student finds every registered capability without knowing its route.

- Global `⌘K` `<UniversalSearch />` reads `learningCapabilityRegistry.list()`, matches on `title + searchIntents()`, and calls `capability.launch(payload)`.
- Home reads the registry to render **Continue**, **Today's Mission**, **Revision Due**, **Weak Topics**, **Recently Used**, **Pinned**, **Raman Suggestions** — all derived from `recommend()` / `analytics()` / `recentlyUsed`.
- Every completion screen renders `capability.postCompletionActions` as next-step chips.
- Kill hand-coded feature lists on Home/Classroom/Exam-Hub. Menus iterate the registry filtered by `entryPoints`.

Acceptance: navigating from Home / Search / Raman reaches all 39 capabilities; no menu item is hard-coded.

## Phase 4 — Primary destination consolidation

Now-safe UI work, one destination per PR:

- **Classroom**: five tabs (Learn / Understand / Practice / Revise / Resources) rendered from registry, filtered by `workspace === "classroom"`.
- **Exam Hub**: seven tabs from registry `workspace === "exam-hub"`.
- **Raman**: single orchestration surface; sub-routes become in-app panels. Retain `/raman/mentor` premium page.
- **Profile**: absorbs Community, Achievements, Progress, Referrals, Career, Settings, Billing as sub-tabs.
- Remove Community from primary nav; add Search to primary nav (mobile bottom nav + desktop header).

Old routes remain as aliases from Phase 2.

## Phase 5 — Raman orchestration

- Raman's `ramanDo(intent)` composes capabilities via `capability.launch` — the "adsorption" example (Reader → Notes → Mind Map → Flashcards → Quiz → Revision → Quest → Memory) runs without page navigation.
- Every capability publishes `capability-completed` events; Raman chains the next via `exitActions` / `postCompletionActions`.
- Floating assistant becomes the app-wide Raman entry point.

## Phase 6 — Ambient Quest + cleanup

- Every learning event contributes to Quest through the existing `quest_*` tables — no explicit "open Quest" step.
- `/quest` becomes a visualiser only; challenges surface through Profile.
- After 30 days of alias telemetry showing < 1% traffic on a legacy route, that route file may be removed. (Not before.)

## Guardrails (apply to every phase)

- Do not touch: auth, RLS, migrations, existing APIs, feature flags, telemetry pipelines, AI provider wiring, admin routes, `src/integrations/**` generated files.
- Every PR: typecheck clean, no removed capability, redirect coverage test for aliased routes, registry snapshot test.
- Admin remains at `/admin/*` and is never surfaced to students.

## Rollback

Each phase is guarded by a single feature flag (`v4.registry`, `v4.aliases`, `v4.search`, `v4.classroom`, `v4.examhub`, `v4.raman`, `v4.profile`). Disabling a flag reverts that surface to the pre-V4 rendering path; underlying routes and data are unchanged.
