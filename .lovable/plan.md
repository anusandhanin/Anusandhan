# Anusandhan V3 — Migration Blueprint

> Purpose: reorganize the app into 5 destinations (Home, Classroom, Exam Hub, Raman, Profile) without deleting a single existing feature. No UI changes ship in this document — this is the map that every subsequent implementation phase will follow.

---

## 1. Guiding Rules

1. **Nothing is deleted.** Every existing route stays reachable; V3 changes the *primary* entry points, not the underlying routes.
2. **Old URLs keep working.** Legacy routes remain and, once V3 nav ships, render inside their new home OR redirect via `<Navigate>` to the canonical V3 path. This protects bookmarks, emails, deep links, Raman memory, and analytics.
3. **Backend is untouched.** Learning Intelligence Engine, Supabase schema, RLS, edge/server functions, AI provider, worker framework, RAG, storage — all preserved. Only presentation and navigation shift.
4. **One slice at a time.** Each phase below is independently shippable and independently revertible. No phase depends on a later phase compiling.
5. **Feature parity gate.** A phase is "done" only when every feature it touched is reachable from the new nav AND from its old URL.

---

## 2. Five Destinations — Canonical Map

| Destination | Route root | Purpose |
|---|---|---|
| Home | `/dashboard` (kept) or new `/home` alias | Command center — today's mission, continue, insights |
| Classroom | `/classroom` (new shell) + `/study-hub/*` (kept) | Chapter-centric Learn → Understand → Practice → Master → Revise → Resources |
| Exam Hub | `/exam-hub`, `/exam-hub/$examId`, `/exam-studio/*` (kept) | Exams, PYQs, mocks, notifications, cutoffs, strategy |
| Raman | `/raman`, `/mentor` (kept), `/ai/tutor` (kept), `/ai/doubt-solver` (kept) | Unified AI companion + premium mentor |
| Profile | `/profile` (kept) | Identity, achievements, certificates, subscription, settings |

---

## 3. Exhaustive Feature → V3 Location Map

Every existing file under `src/routes/_authenticated/` and public routes, mapped. "Keep route" means the file stays; V3 nav just points elsewhere.

### 3.1 Home (surface: `/dashboard`)

| Current | V3 location | Action |
|---|---|---|
| `dashboard.tsx` | Home | Rename surface to "Home"; keep route path |
| `analytics.tsx` | Home → "Learning Insights" card links here | Keep route |
| `weekly-report.tsx` | Home → insights link | Keep route |
| `progress.tsx` | Home → progress module | Keep route |
| `timeline.tsx` | Home → recent activity link | Keep route |
| `journey.tsx` | Home → journey module | Keep route |
| `challenges.tsx`, `daily-challenges` | Home → daily mission module | Keep route |
| `gamification.tsx`, `badges.tsx`, `achievements.tsx`, `certificates.tsx` | Home (streak/xp) + Profile (collection) | Keep routes; surface in both |
| `changelog.tsx` | Home → "What's new" strip | Keep route |
| `settings.notifications.tsx` | Home notifications inbox + Profile settings | Keep route |
| `onboarding.tsx` | Home (first-run) | Keep route |

### 3.2 Classroom (surface: `/classroom` shell + chapter view)

Classroom shell will wrap the existing `study-hub` routes. The chapter view exposes 6 stages; each stage is a **presentation** that mounts existing tool components — nothing is rewritten.

| Stage | Mounts (existing) |
|---|---|
| Learn | `ai.notes`, `ai.pdf` (reading mode), `ai.infographics` (reading assets), `study-hub-content` (`learn-stage.tsx`) |
| Understand | `ai.tutor` (chapter-scoped), `ai.doubt-solver`, `concept.$topic`, `study-hub-content` (`explore-stage.tsx`, `discuss-stage.tsx`) |
| Practice | `ai.quiz-generator`, `ai.quiz-studio`, `quizzes`, `quiz.$id`, `pyqs`, `pyqs.session.$id`, `ai.mock-tests`, `study-hub-content` (`apply-stage.tsx`) |
| Master | `learning-map`, `mistake-book`, `performance`, `recovery-tasks`, `learner_stats` surfaces, `study-hub-content` (`master-stage.tsx`) |
| Revise | `ai.smart-flashcards`, `ai.flashcards-studio`, `flashcards`, `ai.revision-studio`, `revision-pack.$id`, `study-hub-content` (`revise-stage.tsx`) |
| Resources | `library`, `bookmarks`, `notes`, `ai.mind-maps`, `ai.infographics`, uploaded PDFs, generated files |

| Current | V3 location | Action |
|---|---|---|
| `study-hub.index.tsx` | Classroom home (chapter list) | Move under `/classroom` in nav |
| `study-hub.$topic.tsx` | Classroom chapter view (6 stages) | Extend to render stage tabs |
| `study-hub.new.tsx` | Classroom → "New chapter" | Keep |
| `ai.notes.tsx` | Classroom → Learn → Notes | Keep route; nav removed from sidebar |
| `notes.tsx` | Classroom → Resources | Keep |
| `ai.pdf.tsx` | Classroom → Learn → Read | Keep |
| `ai.infographics.tsx` | Classroom → Learn/Resources | Keep |
| `ai.mind-maps.tsx` | Classroom → Resources | Keep |
| `ai.tutor.tsx` | Classroom → Understand + Raman | Keep, dual entry |
| `ai.doubt-solver.tsx` | Classroom → Understand + Raman | Keep |
| `ai.learning.tsx` | Classroom → Master | Keep |
| `concept.$topic.tsx` | Classroom → Understand deep-link | Keep |
| `ai.quiz-generator.tsx` | Classroom → Practice | Keep |
| `ai.quiz-studio.tsx` | Classroom → Practice | Keep |
| `quizzes.tsx`, `quiz.$id.tsx` | Classroom → Practice | Keep |
| `ai.mock-tests.tsx` | Classroom → Practice + Exam Hub → Mocks | Dual entry |
| `pyqs.tsx`, `pyqs.session.$id.tsx` | Classroom → Practice + Exam Hub → PYQs | Dual entry |
| `mistake-book.tsx` | Classroom → Master | Keep |
| `ai.smart-flashcards.tsx`, `ai.flashcards-studio.tsx`, `flashcards.tsx` | Classroom → Revise | Keep |
| `ai.revision-studio.tsx`, `revision-pack.$id.tsx` | Classroom → Revise | Keep |
| `library.tsx`, `bookmarks.tsx` | Classroom → Resources | Keep |
| `learning-map.tsx` | Classroom → Master overview | Keep |
| `ai.study-planner.tsx`, `planner.tsx` | Classroom → Master (plan) + Raman Mentor | Dual entry |

### 3.3 Exam Hub (surface: `/exam-hub`)

| Current | V3 location | Action |
|---|---|---|
| `exam-hub.index.tsx`, `exam-hub.$examId.tsx` | Exam Hub root | Keep |
| `exam-studio.tsx`, `exam-studio.$exam.tsx` | Exam Hub → per-exam studio | Keep |
| `ai.mock-tests.tsx` | Exam Hub → Mocks (also in Practice) | Dual entry |
| `pyqs.tsx`, `pyqs.session.$id.tsx` | Exam Hub → PYQs (also in Practice) | Dual entry |
| `comparator.tsx` | Exam Hub → Compare exams | Keep |
| `compete.tsx`, `leaderboard` (public) | Exam Hub → Compete | Keep |
| `career.tsx` | Exam Hub → Career intelligence | Keep |
| `exam_notifications` surfaces | Exam Hub → Notifications | Keep |

### 3.4 Raman (surface: `/raman`)

| Current | V3 location | Action |
|---|---|---|
| `raman.tsx` (public) | Raman landing | Keep |
| `mentor.tsx` | Raman → Mentor (Premium tab) | Keep |
| `ai.tutor.tsx` | Raman → Tutor (also in Classroom) | Dual entry |
| `ai.doubt-solver.tsx` | Raman → Doubts (also in Classroom) | Dual entry |
| `ai.nova.tsx` | Raman → Nova companion | Keep |
| `nova_*` messages/sessions | Raman conversation history | Keep |
| `ai.study-planner.tsx` | Raman Mentor → Adaptive plan | Dual entry |

### 3.5 Profile (surface: `/profile`)

| Current | V3 location | Action |
|---|---|---|
| `profile.tsx` | Profile root | Keep |
| `achievements.tsx`, `badges.tsx`, `certificates.tsx` | Profile → Collection | Keep |
| `settings.notifications.tsx` | Profile → Settings | Keep |
| `bookmarks.tsx` | Profile → Saved (also in Classroom → Resources) | Dual entry |
| `changelog.tsx` | Profile → What's new (also on Home) | Dual entry |

### 3.6 Admin (unchanged)

`admin.*` stays under `/admin/*`; not part of the 5-destination user nav. Reachable via Profile → Admin (role-gated) and current admin entry.

### 3.7 Public routes (unchanged)

`index`, `about`, `contact`, `pricing`, `privacy`, `terms`, `classroom` (public), `exam-hub/*` (public), `categories/*`, `raman`, `leaderboard`, `auth`, `auth-callback`, `sitemap.xml` — all kept as-is.

---

## 4. Dependencies & Risks

| Risk | Mitigation |
|---|---|
| Deep links in emails / Raman memory reference `/ai/notes` etc. | Keep every route file. V3 nav points at new canonical paths, old paths still resolve. |
| Learning Intelligence Engine writes tied to component mount paths | Verified only Supabase tables/functions are touched; presentation move is safe. |
| `beforeLoad` auth gate on `_authenticated` | Untouched; new Classroom shell mounts as a child route so gate still runs. |
| `MissionSession` icon-normalization crash (recent P0) | Already patched; no regression risk from nav changes. |
| Dual entry points causing duplicated analytics | Attribute events with a `surface` field ("classroom" vs "exam-hub") — additive, no schema change. |
| SEO for public pages | No public route paths change. |
| Search index (`universal-search`) references old routes | Update the label/route table in one file per phase. |

---

## 5. Phased Implementation (post-blueprint)

Each phase = one PR-sized change. UI work begins **only after this blueprint is approved.**

- **Phase 0 — Blueprint (this doc).** No code.
- **Phase 1 — Nav collapse.** Sidebar/mobile-bottom-nav to 5 destinations. Existing tool routes reachable via Classroom stage tabs and search. Old routes untouched.
- **Phase 2 — Classroom shell.** Extend `study-hub.$topic` with the 6 stage tabs mounting existing components. Add `/classroom` as alias to `study-hub.index`.
- **Phase 3 — Home command center.** Compose existing modules (mission, continue, insights, streak) on `/dashboard`; surface renamed to "Home".
- **Phase 4 — Exam Hub consolidation.** Move mocks/PYQs surfacing into `/exam-hub` while keeping Classroom Practice dual entry.
- **Phase 5 — Raman unification.** `/raman` becomes the tabbed hub (Tutor / Doubts / Nova / Mentor).
- **Phase 6 — Profile consolidation.** Achievements/certs/settings under one Profile shell.
- **Phase 7 — Unified design pass.** Apply the premium visual language across the now-consolidated surfaces (spacing, glass, motion, typography).
- **Phase 8 — Universal search + intelligence graph hooks.** Wire surface attribution and cross-links.

Each phase ends with a checklist: every route in section 3 is reachable through both the new nav AND its legacy URL.

---

## 6. Success Criteria for the Blueprint

- [x] Every current `_authenticated/*` route file has a row in section 3.
- [x] No feature is marked "removed".
- [x] No backend change proposed.
- [x] Old URLs continue to resolve after each phase.
- [x] Phases are independently shippable.

Ready for approval. On approval, I'll open Phase 1 (nav collapse) as the first implementation slice.
