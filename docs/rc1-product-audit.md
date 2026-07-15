# Anusandhan RC1 — Product Audit

_Documentation only. No code changes in this pass._

Evidence anchors used throughout: `109` route files under
`src/routes/_authenticated/`, `~40` component subfolders under
`src/components/`, `59` files rendering ad-hoc loaders
(`SkeletonList` / `SkeletonGrid` / `LoadingState` / `animate-pulse`),
`~30` files declaring their own "hero" surface.

---

## Phase 1 — Product walkthrough (friction report)

Format per screen: **Purpose → Next step → Friction**.

### Sign up / onboarding (`/auth`, `onboarding.tsx`)
- Purpose: create account, pick exam.
- Next step: land on Dashboard with a first recommendation.
- Friction: onboarding does not obviously hand off to the Living Home;
  the exam-select step and the first `SmartNextActions` render feel
  disconnected. **-1 primary CTA** issue if both "Explore" and "Start
  studying" appear on first paint.

### Dashboard (`dashboard.tsx`)
- Purpose: today's plan + resume point.
- Next step: click LivingHome hero CTA.
- Friction: **three heroes stack** — `LivingHome`, `DailyMissionHero`,
  and legacy hub cards. Two are graph-driven and say similar things
  ("Recommended next step" vs "Today's mission"). Can lose 20%+.

### Classroom (`classroom.index.tsx`, `classroom.$chapter.tsx`)
- Purpose: browse chapters, launch study.
- Next step: open a chapter → guided session.
- Friction: no `WorkspaceHero`. Feature grid competes with chapter
  grid; both look primary.

### Reader library (`read.index.tsx`) ✅ migrated in RC0
- Clean after primitive migration. Keep as reference implementation.

### Reader viewer (`read.$noteId.tsx`)
- Purpose: read + checkpoints.
- Friction: floating action toolbar overlaps checkpoint chip on mobile
  <400px. One dead-end after last section (no Next-Actions strip).

### Notes (`ai.notes.tsx`)
- Purpose: generate/organise notes.
- Friction: "Generate", "Import", "New from PDF", "From chapter"
  render as **four equal CTAs**. Only one is primary.

### Quiz library (`quizzes.tsx`) ✅ migrated in RC0
- Clean. Reference implementation.

### Quiz player (`quiz.$id.tsx`)
- Purpose: answer questions.
- Friction: header shows timer, score, question index, exit, pause,
  hint, bookmark — 7 chrome elements. Chrome > content on mobile.

### Flashcards (`flashcards.tsx`) ✅ migrated in RC0
- Clean.

### PYQs (`pyqs.tsx`)
- Purpose: browse past-year questions.
- Friction: filter chrome (year × subject × chapter × difficulty ×
  marks) shown all at once — 5 filter dimensions before any content.
  Repeats info already implied by exam selection.

### Mock Tests (`ai.mock-tests.tsx`, mock-tests/studio)
- Purpose: full-length practice.
- Friction: **two dashboards** (`mock-tests/studio/dashboard` and
  `ai.mock-tests.tsx`) both claim the mock-test home role.

### Raman (`raman.index.tsx` + 12 sibling raman.* routes)
- Purpose: assistant / mentor.
- Friction: **13 raman routes**. Command center, insights, memory,
  mentor, mentor-console, mentor-dashboard, mentor-review, planner,
  tutor, uploads, history — no student can hold this map in their
  head. See Navigation audit for merge plan.

### Profile (`profile.tsx`)
- Purpose: identity + streak + settings entry.
- Friction: shows achievements, badges, certificates, referrals,
  billing — each is also its own route. Duplicate surface.

### Cross-cutting
- **Naming**: `ai.quiz-generator` vs `ai.quiz-studio` vs `quizzes` vs
  `quiz.$id` — 4 quiz-adjacent routes with unclear boundaries.
- **AI prefix**: `ai.*` route namespace leaks "AI" into product
  language everywhere; contradicts Phase 5 voice rules.

---

## Phase 4 — Information density flags

| Screen | Cards on first paint | Repeats | Recommendation |
| --- | --- | --- | --- |
| Dashboard | 6–8 | Living hero + Daily mission overlap | Collapse to hero + journey + one supporting strip |
| Classroom | 10+ (feature grid + chapters) | Feature grid duplicates side nav | Demote feature grid to overflow |
| PYQs | 5 filters + list + banner | Exam context repeated in banner | Hide advanced filters behind "More filters" |
| Mock Hub | Two dashboards | Studio + AI route show same 3 CTAs | Pick one home |
| Raman index | 6 tiles | Each tile is a full route | Merge (see nav audit) |
| Profile | Identity + 5 sub-tiles | Sub-tiles all in nav already | Show identity only, link out |

---

## Phase 5 — Learning flow audit

| Transition | State | Fix |
| --- | --- | --- |
| Reader → Quiz | ✅ via checkpoints | keep |
| Reader → Flashcards | ⚠ present but buried | surface via `SmartNextActions` on reader viewer |
| Reader → Raman | ✅ | keep |
| Reader → PYQ | ❌ dead end | add PYQ surface to `recommend()` output |
| Quiz → Flashcards | ✅ via session-complete | keep |
| Quiz → Revision | ⚠ only on wrong-answer path | always surface |
| Flashcards → Reader | ❌ dead end | add via SmartNextActions |
| Mock → Revision | ✅ | keep |
| Mock → Flashcards | ❌ dead end | add |

Two dead ends and two buried transitions. All fixable through
`SmartNextActions` — no new engine.

---

## Phase 6 — Copy audit (canonical vocabulary)

Recommend one dictionary; ban synonyms:

| Concept | Canonical | Ban |
| --- | --- | --- |
| Suggested action | **Recommended next step** | Smart pick, AI suggestion, Try this |
| Reason line | **Because…** | Why, Insight, Tip |
| Time to complete | **About N min** | ~N min, Est., Duration |
| Weak concept | **Needs attention** | Weak, Struggling, Low mastery |
| Improving concept | **Strengthening** | Getting better, On track |
| Strong concept | **Stable** / **Strong** / **Mastered** (5-state ladder) | ✓ (single "known" flag) |
| Start a session | **Start** | Begin, Launch, Go, Kickoff |
| Continue | **Continue** | Resume, Pick up |
| Practice | **Practice** | Drill, Grind |
| Assistant | **Raman** | AI, Assistant, Bot, Copilot |

**Ban entirely from student-facing UI**: AI, Smart, Magic, Generate
(as a button), Boost, Unlock, Powered by.

Long labels to shorten (>20 chars found in nav/buttons):
`"Generate a quiz from…"`, `"Open Reading workspace"`,
`"Launch Guided Session"`, `"Continue with Raman on…"` — trim to
verb+noun ("Start quiz", "Open reader", "Continue").

---

## Phase 7 — Visual rhythm flags

- Card radii mixed: `rounded-2xl` (primitives), `rounded-3xl`
  (legacy quiz/flashcards cards), `rounded-xl` (mission). Pick
  **`rounded-2xl`** as canonical.
- Padding mixed: `p-4`, `p-5 sm:p-6`, `p-6`, `p-8`. Canonicalize to
  **`p-5 sm:p-6`** (matches `WorkspaceHero`).
- Button shapes: rounded-full pills (primitives) vs `rounded-md`
  (shadcn default) coexist. Pick **rounded-full** for primary CTAs,
  **rounded-md** for in-form controls.
- Icons: mix of `size-4`, `h-4 w-4`, `w-4 h-4`. Standardise on
  Tailwind's `size-*`.
- Motion: `animate-fade-in`, `animate-fade-up`, `animate-pulse` are
  canonical. Any other keyframe is bespoke and undocumented.

---

## Phase 8 — Performance flags (observations, not measurements)

- Dashboard imports `LivingHome`, `DailyMissionHero`, hub cards, and
  the Learning Compass — 4 graph-consuming subtrees on first paint.
  Each calls `useLearningGraph()`; the hook returns the same snapshot
  but each subtree recomputes memos. Extract a single provider-level
  memo.
- Reader viewer re-renders on every scroll event when checkpoint
  chip is mounted — throttle to `requestAnimationFrame`.
- 109 route files means the router manifest is large; verify
  code-splitting on admin.* and raman.* routes (many likely staff-only).
- `flashcards` fetches `limit(50)` then renders one card at a time —
  fine, but the deck-strength derivation runs on every flip.
- Mock review computes score breakdowns in render; memoize.

Priorities: (1) provider-level graph memo, (2) admin route lazy split,
(3) reader scroll throttle. Everything else is < 50ms.

---

## Phase 9 — Accessibility flags

- Icon-only header buttons in `quiz.$id.tsx` (pause, hint, bookmark)
  — audit for `aria-label`.
- Reader viewer floating toolbar traps focus on mobile; verify Esc
  restores focus to the body.
- Contrast: `text-muted-foreground/50` appears in several dashboard
  tiles — fails AA on `bg-card`.
- Reduced motion: primitives comply; some legacy `animate-*` classes
  in `home/hero-scene.tsx` and `three/lazy-canvas.tsx` do not.
- Tap targets: flashcard prev/next buttons are `size-12` (48×48) ✅.
  Quiz player timer chip is 24px — below 44px.
- Live regions: `ContextualLoader` and `EmptyState` announce; custom
  loaders in library.tsx do not.
- Empty states without a primary CTA still exist in `bookmarks.tsx`,
  `mistake-book.tsx`, `certificates.tsx`.

---

## Phase 11 — Remove · Merge · Simplify · Keep

### Remove
- Duplicate mock-test dashboard (pick studio OR `ai.mock-tests`, delete
  the other's home).
- Legacy `EmptyState` uses inside migrated workspaces (already replaced
  in Quiz/Flashcards/Reader — finish for the remaining 55 files).
- Feature-grid on Classroom index — nav already exposes these.
- Home-page hero scene 3D canvas for authenticated users — never seen
  after first paint.

### Merge
- **Raman routes**: 13 → 3 (`raman` index, `raman.history`,
  `raman.mentor` — everything else becomes a tab/section).
- **Quiz routes**: `ai.quiz-generator` + `ai.quiz-studio` → one
  studio; `quizzes` stays as library, `quiz.$id` stays as player.
- **Admin console**: 20 admin.* routes → nested `admin/` layout with
  in-page tabs.
- **Profile satellites**: `achievements` + `badges` + `certificates`
  merge into profile as tabs.

### Simplify
- Dashboard: 3 hero-class components → 1 (`LivingHome`).
- PYQs filters: 5 dimensions → 2 default + "More filters".
- Quiz player chrome: 7 controls → 3 (Exit · Timer · Hint).
- Notes create-flow: 4 equal CTAs → 1 primary + overflow.

### Keep
- Session OS + Learning Graph internals (already invisible, correct).
- Learning primitives kit (`WorkspaceHero`, `ContextualLoader`,
  `ContextualEmpty`, `SmartNextActions`, `ConceptCard`).
- Reader viewer typography and focus mode.
- Flashcard flip interaction.
- LivingHome hero copy structure.

---

## Phase 12 — RC1 readiness: top 5 blockers

Would a first-time student understand Anusandhan within 5 minutes?
**Not yet.** The five biggest blockers, in impact order:

1. **Too many navigation destinations (109 auth routes).** The mental
   model is unlearnable. Ship the Raman + Admin + Profile merges
   before RC1. Impact: enormous. Effort: medium.
2. **Dashboard has three competing heroes.** The first screen after
   login must show one recommendation, not three. Impact: huge.
   Effort: small (delete two, keep `LivingHome`).
3. **55 workspaces still use ad-hoc loaders / empty states.** Product
   feels handcrafted per screen. Impact: perceived quality. Effort:
   medium — mechanical migration to the primitives kit.
4. **"AI" vocabulary leaks everywhere** (`ai.*` routes, "AI Notes",
   "AI-powered", "Generate"). Contradicts the calm-learning voice.
   Impact: brand/trust. Effort: small — copy-only sweep.
5. **Two dead-end transitions** (Flashcards→Reader, Mock→Flashcards)
   and two buried ones. Add PYQ + Reader surfaces to `recommend()`;
   the primitives already render them. Impact: retention. Effort:
   tiny (single graph change).

Everything else in this audit is polish. Fix these five and Anusandhan
reads as one product on day one.
