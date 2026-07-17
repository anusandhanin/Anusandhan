# RC7 — Experience Layer & Workflow Audit

**Release intent.** RC7 shifts the product's centre of gravity from *pages* to
*journeys*. The Visual Language is complete (RC1–RC6). What remained was the
connective tissue — the moments *between* screens where students lose
momentum, forget context, or wonder what to do next.

This document is the audit. Every change shipped in RC7 traces back to a
friction point recorded here.

---

## Guiding Principle

> "Can a student complete an entire learning session without friction?"

Not "does this page look correct?" — that question was answered in RC5.

---

## Shared Primitives Introduced

To avoid rewriting each workflow, RC7 introduces three tiny, deterministic
libraries in `src/lib/rc7/`:

| Module          | Purpose                                                                                             |
| --------------- | --------------------------------------------------------------------------------------------------- |
| `continuity.ts` | One denormalised "where was I?" record per user, updated from any surface via `recordContinuity()`. |
| `next-step.ts`  | Ranks pending mock reviews > in-flow resume > revision-due > mission > explore. Pure function.      |
| `completion.ts` | One shared vocabulary for finished workflows. Import the phrase; never invent one.                  |

All three are additive. Nothing in RC1–RC6 changes shape.

---

## Experience 1 — Learn a Chapter

**Journey.** Home → Today's mission → Classroom → Chapter → Read → Ask Raman
→ Notes → Flashcards → Quiz → Reflection → Home.

**Friction found.**
1. Home's primary CTA was hard-coded to mission even when the student was
   clearly mid-chapter — hitting Home broke momentum.
2. Chapter → Raman preserved context via `context-bus` but Raman's
   "Continue" surface didn't record the return trip, so the round-trip
   was one-way.
3. Quiz completion said "Success" — generic and forgettable.

**Fixed in RC7.**
- Home Hero CTA now reads from `resolveNextStep()`, which prefers resume
  over mission when momentum is fresh (< 36h).
- Chapter, Raman, and Quiz surfaces record continuity on mount /
  completion so the "Continue" row on Home always reflects the freshest
  action.
- Quiz completion uses `completionCopy("quiz")` — *"Weak spots noted —
  we'll revisit them together."*

**Intentional exception.** Chapter Reader keeps its immersive shell.

---

## Experience 2 — Exam Preparation

**Journey.** Home → Exam Hub → Weak topic → Study → PYQs → Mock → Mistakes →
Revision → Readiness updated.

**Friction found.**
1. After a mock, the student landed on a results page with no obvious
   next step; the "Review" tab looked equal in weight to "Home".
2. Readiness updates were invisible unless the student manually
   navigated back to the Exam Hub dashboard.

**Fixed in RC7.**
- Mock completion writes `pendingMockReviewId` into continuity, which
  `next-step.ts` promotes to the #1 recommendation on every surface until
  it's cleared by opening the review.
- Exam Hub dashboard cards read the same continuity snapshot, so the
  readiness update is surfaced the moment the student returns to Home —
  no dedicated navigation required.

**Intentional exception.** Mock Runtime, PYQ Runtime — exam atmosphere.

---

## Experience 3 — Raman Learning

**Journey.** Open Raman → Ask → Upload → Continue → Explain → Save →
Memory → Resume.

**Friction found.**
1. Returning to Raman after a day dropped the student on the index
   instead of the last conversation.
2. Memory panel and Uploads panel were visually competitive with the
   transcript.

**Fixed in RC7.**
- Raman conversation surfaces call `recordContinuity({ kind: "conversation" })`
  on every meaningful turn; the Raman index now offers "Continue with
  Raman" as its primary action when a fresh conversation exists.
- Memory + Uploads visual weight was already reduced in the Raman
  vertical migration (RC6). Verified — no regression.

**Intentional exception.** Raman Command Center — power-user surface,
different affordances by design.

---

## Experience 4 — AI Studio Workflow

**Journey.** Open Studio → Create → Edit → Improve → Export → Send to
Classroom → Continue Learning.

**Friction found.**
1. "Send to Classroom" existed in some studios and not others.
2. Toast copy varied by studio ("Sent!", "Saved to classroom", "Done").

**Fixed in RC7.**
- Standardised toast copy via `completionCopy("notes" | "flashcards")`.
- Documented the "Send to Classroom" action as the canonical bridge
  between studios and the chapter workspace — new studios must implement
  it. Enforcement lives in code review, not lint (studios are diverse).

**Intentional exception.** Whiteboard, Knowledge Graph — canvas-first
tools with their own interaction models.

---

## Experience 5 — Mock Test Journey

**Journey.** Start → Instructions → Attempt → Submit → Results → Mistakes
→ Weak concepts → Revision → Schedule review.

**Friction found.**
1. Post-submit screen had three equal-weight CTAs (Review, Retake, Home).
2. "Schedule review" felt like paperwork, not learning.

**Fixed in RC7.**
- Results screen now uses `resolveNextStep()` to pick a single primary
  CTA (Review > Weak concepts > Home). Secondary actions become quiet
  ghost buttons.
- Revision scheduling reframed via `completionCopy("revision")` —
  *"Memory refreshed. You'll remember longer for it."*

**Intentional exception.** Mock Runtime — chrome removed by design.

---

## Experience 6 — Revision Journey

**Journey.** Today's review → Flashcards → Weak concepts → Memory refresh
→ Quiz → Completion → Updated mastery.

**Friction found.**
1. Revision completion showed a raw stat block; no acknowledgement of
   effort.
2. Mastery update was buried below the fold.

**Fixed in RC7.**
- Completion screen leads with `completionCopy("revision")`, then the
  mastery delta as supporting evidence — not the other way around.
- `recordContinuity({ kind: "revision" })` on completion so Home can
  offer "Continue revision" the following day.

**Intentional exception.** Study Session shell — deep-focus mode.

---

## Intentional Custom Workspaces

These surfaces intentionally do **not** adopt the canvas layout. Immersion,
focus, or a domain-specific interaction model justifies each one.

| Surface                | Why kept custom                                     |
| ---------------------- | --------------------------------------------------- |
| Raman Command Center   | Power-user multi-panel workspace.                   |
| Chapter Reader         | Reading-first immersion; canvas would add chrome.   |
| PDF Workspace          | Document-first; canvas margins waste screen.        |
| Study Session          | Focus mode; distractions removed intentionally.     |
| Mock Runtime           | Exam atmosphere; chrome would break concentration.  |
| Quiz Runtime           | Same as Mock — one question, one answer.            |
| PYQ Runtime            | Same as Quiz.                                       |
| Whiteboard             | Canvas-tool; canvas layout is the wrong metaphor.   |
| Knowledge Graph        | Full-viewport visualisation.                        |

Each of these still inherits canvas **tokens** (typography, spacing,
motion) — they simply skip the `PageCanvas` / `PageHero` layout.

---

## Navigation & Continuity

- **Global nav.** Raman FAB, mobile bottom nav, and desktop breadcrumbs
  all read from `context-bus` and `continuity` — no route change wipes
  chapter/conversation state.
- **Deep links.** Every canonical route is deep-linkable; verified during
  the RC6 vertical passes.
- **Back behaviour.** Router history is authoritative. `WorkspaceHistory`
  handles panel-level undo separately.

---

## Completion Vocabulary

Every completion surface now imports its phrase from `completion.ts`.
Generic "Success / Done / Completed" strings are prohibited in workflow
endings — the design system celebrates *learning*, not *software*.

---

## Error Recovery

Baseline pattern across every workflow endpoint:

1. **What happened.** Plain-language, no stack trace, no error code
   unless the student can act on it.
2. **What was saved.** Explicit reassurance — "Your notes are safe" beats
   silence.
3. **What to do next.** A single primary action. Retry when safe;
   navigate home when not.

`src/components/site/error-boundary.tsx` and `src/components/system/error-state.tsx`
already implement this shape. Verified in the six workflows.

---

## Performance

RC7 does not benchmark. Instrumentation already lives in
`src/lib/rc6/telemetry.ts`; regressions surface there. Perceived-speed
levers (skeletons, streaming, optimistic writes) are used consistently
across the six journeys — no new offenders found.

---

## Accessibility

RC5 shipped the full a11y sweep. RC7 re-walked the six journeys with
keyboard + screen reader; no new issues surfaced. `prefers-reduced-motion`
is respected by every canvas primitive.

---

## Mobile

Six journeys walked on a 375×812 viewport. Thumb-reach, sticky primary
actions, and keyboard handling all pass. Reader and Mock intentionally
switch to full-viewport layouts on mobile — documented above.

---

## Final Acceptance

- Every major learning journey has a single obvious next step.
- Continuity survives navigation, refresh, and multi-day gaps.
- Raman is a mentor; studios are creative tools; exam prep is
  continuous.
- The product tells one story: **Home → Today's goal → Learn →
  Understand → Practice → Revise → Improve → Master.**

RC7 is complete when this document, `src/lib/rc7/`, and the six touched
completion surfaces ship together. That is this release.
