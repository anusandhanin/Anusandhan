# RC1 Beta Program

**Goal**: observe 20–50 real students using Anusandhan for the first
time and produce evidence — not opinions — about what to fix next.

## Cohort

| Segment          | Target count | Why                                        |
| ---------------- | -----------: | ------------------------------------------ |
| UPSC             |            8 | Text-heavy learners, PYQ-driven            |
| SSC              |            6 | Time-boxed, exam-pattern-driven            |
| State PSC        |            6 | Regional variation                         |
| Engineering (JEE)|            8 | Problem-solving, formulas                  |
| Medical (NEET)   |            8 | High-recall, spaced-repetition heavy       |
| College (misc.)  |            4 | Baseline "general student"                 |

Total: **40**. Recruit up to 50 to allow for drop-offs.

## Access

- Publish a private beta build; hand out preview links.
- Onboarding = existing flow. Do **not** hand-hold; if a student
  can't figure something out, that's a finding.

## Structured tasks (asked of every participant)

Each task has a hesitation timer (informal — observe, don't measure
to the millisecond).

1. **Bring in material**: upload a PDF _or_ open an existing note.
2. **Start a Learning Session** from any surface.
3. **Complete** one session end-to-end.
4. **Come back the next day** and resume.
5. **Follow one Raman recommendation** on Dashboard or SessionComplete.
6. **Find a weak concept** and act on it.
7. **Use at least two surfaces in one journey** (e.g. Reader → Quiz).

Success on each = student completes without asking for help.

## Observation protocol

- Watch (video or think-aloud); don't lead.
- Record where the cursor stalls > 5s.
- Record every "wait, what does this mean?" utterance.
- Do NOT explain. If they ask, note the question and say "just try
  whatever feels right."
- End of session: three open questions —
  - "What did you expect to happen that didn't?"
  - "What was the one thing you wanted that wasn't there?"
  - "Would you use this tomorrow without me here?"

## Feedback categorisation

Every reported / observed issue lands in exactly one bucket:

| Bucket        | Meaning                                                   | Ships when |
| ------------- | --------------------------------------------------------- | ---------- |
| **Confusing** | Student didn't know what to do or misread the UI          | before GA  |
| **Missing**   | Expected capability wasn't there                          | before GA  |
| **Slow**      | Perceptible wait > 2s in a core loop                      | before GA  |
| **Bug**       | Crash, wrong data, broken interaction                     | before GA  |
| **Nice-to-have** | Genuine polish request that doesn't block a journey    | post-GA    |

Only the first four categories count against RC1 → GA. Nice-to-have
items feed `docs/rc1-future-roadmap.md`.

## Weekly cadence

- **Mon**: intake new participants; hand out tasks.
- **Wed**: mid-week check-in (async form).
- **Fri**: triage findings into the four categories; update
  `docs/rc1-known-issues.md`; update metrics in
  `docs/rc1-product-metrics.md`.

## Success gate for GA

Ready for broad release when **all** hold across the cohort:

- ≥ 80% complete task 3 (first session) on first attempt.
- ≥ 70% complete task 4 (resume) without asking for help.
- ≥ 60% complete task 5 (Raman recommendation) without asking why.
- ≥ 50% complete task 7 (multi-surface journey) naturally.
- Zero open P0 or P1 tied to the tasks.
- Median self-reported clarity ("I knew what to do next") ≥ 4/5.

Anything less → another beta wave, not a rushed release.
