# Product Consistency Score

Scored 0–10 per workspace across 8 axes. Scores are relative to the
_current_ Anusandhan design system + Session OS + Learning Graph — not
against theoretical perfection. Reasoning is short and evidence-based.

**Axes**
- **Cla** Clarity — does the page state its purpose in one glance?
- **Sim** Simplicity — is it stripped to what matters?
- **Con** Consistency — does it reuse shared primitives + tokens?
- **Dis** Discoverability — can students find the next step?
- **Lrn** Learning focus — does it drive learning, not features?
- **A11y** Accessibility — keyboard/ARIA/contrast/motion/targets.
- **Perf** Performance (observed) — hydration + render weight.
- **Vis** Visual polish — rhythm, spacing, typography, motion.

## Scores

| Workspace                       | Cla | Sim | Con | Dis | Lrn | A11y | Perf | Vis | **Avg** |
| ------------------------------- | --: | --: | --: | --: | --: | ---: | ---: | --: | ------: |
| Dashboard                       |   6 |   4 |   6 |   7 |   8 |    8 |    6 |   7 | **6.5** |
| Classroom index                 |   5 |   4 |   5 |   6 |   7 |    7 |    7 |   7 | **6.0** |
| Reader library                  |   9 |   9 |   9 |   8 |   8 |    9 |    9 |   9 | **8.8** |
| Reader viewer                   |   9 |   8 |   7 |   6 |   9 |    7 |    7 |   9 | **7.8** |
| Notes (`ai.notes`)              |   5 |   5 |   6 |   6 |   6 |    7 |    7 |   7 | **6.1** |
| Quiz library                    |   9 |   9 |   9 |   9 |   9 |    9 |    9 |   9 | **9.0** |
| Quiz player                     |   6 |   4 |   6 |   7 |   9 |    6 |    8 |   7 | **6.6** |
| Flashcards                      |   9 |   9 |   9 |   9 |   9 |    9 |    9 |   9 | **9.0** |
| PYQs                            |   5 |   3 |   6 |   5 |   8 |    7 |    6 |   7 | **5.9** |
| Mock Tests hub                  |   4 |   4 |   5 |   5 |   7 |    7 |    6 |   7 | **5.6** |
| Mock review                     |   7 |   6 |   6 |   7 |   9 |    7 |    6 |   7 | **6.9** |
| Raman index                     |   5 |   3 |   5 |   6 |   8 |    7 |    7 |   7 | **6.0** |
| Raman satellites (12 routes)    |   3 |   2 |   4 |   3 |   6 |    6 |    5 |   6 | **4.4** |
| Profile                         |   6 |   5 |   6 |   7 |   6 |    7 |    8 |   7 | **6.5** |
| Onboarding                      |   7 |   7 |   7 |   7 |   7 |    7 |    7 |   7 | **7.0** |
| Exam Hub                        |   7 |   6 |   7 |   7 |   8 |    7 |    7 |   8 | **7.1** |
| Analytics cluster (7 routes)    |   4 |   3 |   5 |   5 |   6 |    7 |    6 |   6 | **5.3** |
| Admin console (20 routes)       |   6 |   5 |   6 |   6 |  n/a |   7 |    5 |   7 | **6.0** |

## What the scores say

**Reference tier (≥ 8.5)** — Quiz library, Flashcards, Reader library.
These are the three workspaces migrated to the primitives kit. They set
the target; every other workspace should reach 8+ once migrated.

**Solid (7.0–8.4)** — Reader viewer, Onboarding, Exam Hub. Small
polish, no structural change needed.

**Mixed (6.0–6.9)** — Dashboard, Classroom, Notes, Quiz player, Mock
review, Raman index, Profile, Admin. Structurally sound but carry
duplicate heroes, extra chrome, or bespoke loaders. Ship the
migrations in `docs/component-duplication.md` and they move to 8+.

**Below bar (< 6.0)** — Raman satellites (4.4), Analytics cluster
(5.3), Mock Tests hub (5.6), PYQs (5.9). Root cause is _too many
destinations doing similar things_. Fix by executing
`docs/navigation-audit.md` (Raman 13→3, Analytics 7→1 with tabs, Mock
Tests 2 dashboards→1, PYQs filter compression).

## Weighted overall product score

Weighting: Clarity + Simplicity + Discoverability + Learning focus
count double (student-facing outcomes); Perf + Vis + Con + A11y count
single.

**Weighted average across all 18 workspaces: 6.4 / 10.**

The three migrated workspaces average **8.9**. If the remaining
workspaces reach parity via the plans in
`docs/component-duplication.md` and `docs/navigation-audit.md`,
projected weighted average is **8.3 / 10** — RC1 quality bar.

## What blocks 8.3

Same five blockers as `docs/rc1-product-audit.md#phase-12`:

1. Navigation surface (109 → 7 top-level).
2. Dashboard triple hero.
3. 55 ad-hoc loaders / empty states.
4. "AI" vocabulary leak.
5. Two dead-end learning transitions.

None require new features. All are additive or subtractive polish
against systems that already exist.
