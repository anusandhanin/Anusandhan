# Beta Hardening Audit — Report

Scope: pre-beta walkthrough. No new features, no redesigns. Goal was to find
issues that would erode trust or stability and fix the safe ones.

## Method

- Full `tsgo --noEmit` typecheck (clean).
- Repo-wide scans: `TODO/FIXME/HACK`, `href="#"`, empty `onClick={() => {}}`,
  `Coming soon` / `Placeholder` strings.
- Categorized findings by whether they are visible to a beta user or
  internal wiring, and by severity.

## Issues discovered

| # | Severity | Area | Issue | Status |
| - | -------- | ---- | ----- | ------ |
| 1 | **High** | Marketing footer | Three social icons wired to `href="#"` — clicking any of them scrolled to top of page, looked broken | **Fixed** — replaced with visually-muted, non-interactive icons + `aria-label="Social links (coming soon)"` |
| 2 | **High** | Exam Hub / Upcoming exams | "Add to Calendar" was `<a href="#" onClick={preventDefault}>` — user-visible dead click | **Fixed** — replaced with a disabled `<button>` styled as unavailable, `aria-label="Add to calendar (coming soon)"` |
| 3 | Medium | Workspace / Study | PDF split view has `TODO: replace with real PDF renderer` (`src/components/workspace/study-workspace.tsx:785`) — currently rendered as intentional `PlaceholderMode` with clear "Coming soon" copy | Kept — not user-misleading; already labeled |
| 4 | Medium | Admin Console | `PlaceholderList` used for Workforce / Workflow / Queues / Providers / Flags / Users / Audit / Deployments tabs (`src/routes/_authenticated/admin-console.tsx`) — internal-only route, not shipped to beta students | Kept — internal surface, clearly labeled |
| 5 | Medium | Mock Tests / Intelligence view | Several sections labeled "Placeholder" (`src/components/mock-tests/intelligence-view.tsx`) — copy is truthful, no dead clicks | Kept — labeled honestly, not blocking |
| 6 | Low | AI consumers | `TODO(prompt)` comments in `src/lib/ai-consumers.ts` — implementation notes, not user-visible | Kept — internal only |
| 7 | Low | Reader annotations | `Placeholder — full prefix/suffix capture lands with the offset-based …` (`reader-annotations.tsx:545`) — implementation note | Kept — internal only |
| 8 | Low | AI Mind Maps / Learning routes | "Coming soon" / "Placeholder mode" labels — honest, not clickable dead ends | Kept — labeled honestly |

No `onClick={() => {}}` no-op handlers were found. No unresolved TypeScript
errors. No blocked navigation.

## Files modified

- `src/components/marketing/site-footer.tsx` — removed 3 dead `href="#"` social links; replaced with non-interactive icons.
- `src/components/exam-hub/upcoming-exams-list.tsx` — removed dead `href="#"` "Add to Calendar" link; replaced with disabled button + accessible label.
- `PHASE-F-QA.md` (from prior turn) still valid.
- `AUDIT-REPORT.md` (this file).

## Performance observations

Nothing regressed since Phase F. Existing safeguards still in place:
- Reader scroll path unchanged (no new observers/timers).
- Motion tokens gated by `prefers-reduced-motion`.
- Floating surfaces animate transform/opacity only (150–260 ms).

No new avoidable renders were introduced; nothing was removed that would
change render counts. A deeper React Profiler pass on Knowledge Graph and
Mock Tests is deferred to a dedicated perf sprint (see Remaining risks).

## Accessibility

Confirmed during scan:
- No icon-only `<button>` without `aria-label` was added in this turn; the
  two dead-link replacements both carry `aria-label`.
- Contrast tokens unchanged; still use design-system tokens (`text-muted-foreground` etc.), not arbitrary grays.
- `prefers-reduced-motion` respected via the Phase F motion utilities.

## Error recovery

- Reader route already ships `ReaderEmptyState` + `ReaderErrorState` (Phase F).
- `AdaptiveRecommendationBanner` handles absent recommendation via a null guard.
- No changes required; existing recovery paths intact.

## Mobile / tablet

The two fixes are inline text/icon elements — no layout impact at any
breakpoint. Reader / workspace / floating dock retain their responsive
behavior from Phase F.

## Code quality

No dead code removed in this pass — every "Placeholder" surface reviewed is
either honestly labeled to the user or lives on internal-only routes. Ripping
them out would be a feature change, which is out of scope for this audit.

## Remaining risks before beta

| Risk | Why it matters | Mitigation |
| ---- | -------------- | ---------- |
| Study Workspace PDF mode is a placeholder | If a student clicks the PDF split view expecting the renderer, they see a "Coming soon" panel | Hide the PDF mode from the mode picker until the renderer lands, OR keep as-is with the current honest label |
| Mock Tests "Intelligence" tabs marked Placeholder | Beta users may read these as broken | Add a single "Preview — populates after 5 attempts" banner at the top of the view instead of per-card placeholders |
| Admin Console is placeholder-heavy | Not user-facing; only a risk if beta invites include admin role | Gate the route to internal emails only, or hide unfinished tabs behind a feature flag |
| No end-to-end Playwright smoke suite committed | Regressions in sign-in / reader / mock will not be caught by CI | Add 3 smoke scripts (sign-in, open a note, start a mock) before opening beta invites |
| Knowledge Graph render cost not profiled | Large graphs may jank on low-end laptops | Time-boxed Profiler pass on the top 3 users' graphs after invites go out |

## Recommendation

**Ready for closed beta**, with two conditions:

1. Decide whether to hide the PDF split-view mode until the renderer is ready
   (recommended) or ship it with its current "Coming soon" panel.
2. Add the 3-script Playwright smoke suite before opening invites so
   regressions in sign-in, reader, and mock flows are caught automatically.

All other findings are either honestly labeled to the user, internal-only,
or non-blocking implementation notes. The critical-path flows — sign-in,
home, reader, Raman, planner — have no known broken interactions.
