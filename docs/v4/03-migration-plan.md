# V4 Migration Plan — Matrix + Phases

Nothing is deleted until every dependency has migrated. Every change
ships behind a feature flag with an explicit rollback path.

## Migration matrix (per route)

Every legacy route follows the same row shape. The full matrix is
generated from `src/lib/learning-capabilities/migration/plan.ts`; a
representative sample is below.

```text
Current Route          Capability          Owner Surface   Future Entry Points                     Phase   Feature Flag             Removal Strategy                          Rollback
--------------------   -----------------   -------------   -------------------------------------   -----   ----------------------   ---------------------------------------   -----------------
/dashboard             home-dashboard      home            /home                                   P2      v4.home.dashboard        Redirect for 2 releases → delete file     Flip flag off; keep legacy component
/ai/notes              notes               classroom       /classroom/notes                        P4      v4.classroom.notes       Redirect after Classroom UI ships         Flip flag; classroom falls back to old ai.notes
/ai/flashcards         flashcards          classroom       /classroom/flashcards                   P4      v4.classroom.flashcards  Redirect after Classroom UI ships         Flip flag off
/ai/quiz               quizzes             classroom       /classroom/quizzes                      P4      v4.classroom.quizzes     Redirect after Classroom UI ships         Flip flag off
/mentor                raman-mentor        raman           /raman/mentor                           P5      v4.raman.mentor          Redirect after Raman routing lands        Flip flag off
/nova/*                raman-tutor         raman           /raman + intent payload                 P5      v4.raman.tutor           Redirect after Raman routing lands        Flip flag off
/pdf/$id               pdf-reader          classroom       /classroom/reader/$id                   P4      v4.classroom.reader      Redirect after reader canvas lands        Flip flag off
/mock/$id              mock-tests          exam-hub        /exam-hub/mock/$id                      P4      v4.examhub.mock          Redirect after exam-hub shell lands       Flip flag off
/community/*           community           profile         /profile/community/*                    P4      v4.profile.community     Redirect after profile shell lands        Flip flag off
/settings              account-settings    profile         /profile/settings                       P4      v4.profile.settings      Redirect after profile shell lands        Flip flag off
```

Rules for every row:
- **Future entry points** may include multiple surfaces (Home suggestion,
  Search result, Raman action). They all resolve through the registry.
- **Feature flag** must exist in `beta_remote_config` before the row is
  active. Default = off.
- **Removal strategy** never deletes a route file until (a) redirect has
  been live for at least two releases and (b) telemetry shows <0.5%
  traffic hitting the legacy URL.
- **Rollback** is always: flip the flag off. If the flag is off, the
  legacy route continues to render as before.

## Phases

### Phase 0 — Foundation (this PR, no runtime change)
- Ship `docs/v4/` (registry, audit, plan).
- Ship `src/lib/learning-capabilities/*` infrastructure directories with
  contracts, no adapters, no UI. Nothing consumes them yet.
- Add ESLint rule reserving `src/lib/learning-capabilities/adapters/`
  for future work.

### Phase 1 — Populate registry (adapters, still no UI change)
- Write one adapter per capability under `adapters/`.
- Wire adapters into `registry/index.ts`.
- CI check: every route file has a matching `entryRoutes` entry.
- Feature flag: `v4.registry.enabled` (default off — reads still fall
  back to legacy helpers).

### Phase 2 — Home + Continue Learning consume the registry
- Home Hero + Continue Learning read via
  `discovery/next-step.ts`, backed by the registry.
- Legacy `/dashboard` redirects to `/home` behind
  `v4.home.dashboard`.

### Phase 3 — Universal Search
- `search/index.ts` builds the searchable index from the registry.
- `⌘K` palette surfaces capabilities + artifacts.
- Search returns capabilities, never route strings.

### Phase 4 — Consolidated primary surfaces (Classroom / Exam Hub / Profile)
- Rebuild Classroom, Exam Hub, and Profile shells around registry
  launchers. Legacy `/ai/*`, `/mock/*`, `/community/*`, `/settings`
  redirect behind their per-capability flags.

### Phase 5 — Raman orchestration
- Raman calls capability launchers, never `navigate('/...')`.
- Multi-step chains (Reader → Notes → Mind Map → Flashcards → Quiz)
  execute through `orchestration/plan-runner.ts`.

### Phase 6 — Cleanup
- Delete deprecated route files after two clean releases.
- Remove legacy helpers left behind fallback paths.
- Flip every `v4.*` flag to always-on and remove them.

## Success criteria (blocking Phase 1)

- Every one of the 115+ routes maps to a capability in the registry.
- Every capability has exactly one owner surface.
- Every capability has defined launch points.
- Every capability is searchable (has `searchKeywords`).
- Raman references capabilities only, never routes.
- Home, Continue Learning, Search, and contextual actions all consume
  the same registry.
- No existing functionality is removed.
- Every migration step ships behind a flag with a defined rollback.
