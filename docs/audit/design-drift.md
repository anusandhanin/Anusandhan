# Design Token & Motion Drift

Wave 1 scan. All counts from ripgrep across `src/**/*.{ts,tsx}`.

## Hardcoded color utilities

Pattern searched: `text-white | text-black | bg-white | bg-black | text-gray-N | bg-gray-N | text-slate-N | bg-slate-N | bg-[#…] | text-[#…]`.

- **Total occurrences: 104**
- **Files affected: 104** (roughly one occurrence per offending file, so drift is broad but shallow).

### Top 20 offenders

| Occurrences | File |
| --- | --- |
| 58 | `src/routes/_authenticated/ai.mock-tests.tsx` |
| 45 | `src/components/home/hero.tsx` |
| 37 | `src/components/workspace/study-workspace.tsx` |
| 22 | `src/routes/_authenticated/profile.tsx` |
| 18 | `src/components/mock-tests/pyq-paper-studio.tsx` |
| 18 | `src/components/mock-tests/intelligence-view.tsx` |
| 14 | `src/routes/_authenticated/ai.flashcards-studio.tsx` |
| 13 | `src/components/mock-tests/teacher-views.tsx` |
| 12 | `src/components/marketing/feature-showcase.tsx` |
| 11 | `src/routes/_authenticated/timeline.tsx` |
| 11 | `src/routes/_authenticated/certificates.tsx` |
| 11 | `src/components/marketing/floating-nav.tsx` |
| 11 | `src/components/home/classroom-preview.tsx` |
| 11 | `src/components/ai/interactive-message.tsx` |
| 10 | `src/routes/_authenticated/gamification.tsx` |
| 10 | `src/components/home/meet-raman.tsx` |
| 9 | `src/routes/_authenticated/concepts.$conceptId.tsx` |
| 9 | `src/routes/_authenticated/ai.tutor.tsx` |
| 8 | `src/routes/_authenticated/compete.tsx` |
| 8 | `src/components/workspace/raman-mentor.tsx` |

**Wave 3 remediation:** convert to semantic tokens — `text-foreground`, `text-muted-foreground`, `bg-background`, `bg-card`, `bg-primary` + `text-primary-foreground`, or design-system gradients (`bg-gradient-to-br from-primary to-primary-glow`).

## Raw transition durations

Pattern: `duration-(75|100|150|200|300|500|700|1000)`.

- **64 files** use raw duration utilities directly.
- No shared `DURATION` / `EASE` constants exist yet.

**Wave 2 fix:** introduce `src/lib/motion-tokens.ts` with `DURATION.fast=150`, `DURATION.base=200`, `DURATION.slow=300`, and matching Tailwind class helpers. Waves 3–4 sweep call sites.

## `h-screen` vs `h-dvh`

3 files still use `h-screen` (breaks mobile viewport under keyboards):

- `src/routes/join.$referralCode.tsx`
- `src/components/developer/DeveloperConsole.tsx`
- `src/routes/_authenticated/onboarding.tsx`

**Wave 4 mobile pass:** swap to `h-dvh`.

## Local spinners (Loader2 usage)

`Loader2` from lucide-react appears across **48 files**, most heavily in AI studios:

| Uses | File |
| --- | --- |
| 7 | `src/routes/_authenticated/ai.pdf.tsx` |
| 5 | `src/routes/_authenticated/pyqs.session.$id.tsx` |
| 5 | `src/routes/_authenticated/ai.notes.tsx` |
| 5 | `src/routes/_authenticated/ai.mock-tests.tsx` |
| 5 | `src/routes/_authenticated/admin.pipeline.tsx` |

**Wave 3:** replace with `ThemedLoader` where the surface is a full-panel skeleton; keep `Loader2` only for inline button spinners.

## `border-dashed` empty-state look-alikes

54 files render a `border-dashed` container — the visual signature of a hand-rolled empty state. Top offenders:

- `src/routes/exam-hub.index.tsx` (3)
- `src/routes/_authenticated/ai.tutor.tsx` (3)
- `src/routes/_authenticated/timeline.tsx` (2)
- `src/routes/_authenticated/profile.tsx` (2)
- `src/routes/_authenticated/exam-studio.$exam.tsx` (2)
- +49 more with a single occurrence each

**Wave 3:** migrate to `ThemedEmptyState kind="…"` using the seven presets already defined in `COPY.empty`.

## Icon-only buttons

10 files render `<Button size="icon">…` — every one must carry an `aria-label`. Wave 4 accessibility pass verifies each.

## Summary numbers for the release checklist

| Metric | Wave 1 baseline | 1.0 target |
| --- | --- | --- |
| Files with hardcoded colors | 104 | ≤ 15 (chrome/marketing only) |
| `border-dashed` local empties | 54 | ≤ 5 |
| Local `Loader2` full-panel loaders | ~30 | ≤ 5 |
| `h-screen` occurrences | 3 | 0 |
| Files using `ThemedEmptyState` | 1 | ≥ 25 |
| Files using `ThemedLoader` | 1 | ≥ 15 |
| Files using `UniversalContextBar` | 1 | ≥ 8 |
