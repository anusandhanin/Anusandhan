# Duplicate Primitive Map

Wave 1 findings. Each row identifies a pattern that ships in multiple places when a single shared primitive already exists (or should).

## 1. Section headers

- Pattern: `<div class="flex items-center justify-between"><h2|h3>…</h2></div>` with an actions slot.
- Occurrences in authenticated routes: **≥ 5 hand-rolled instances** (rough undercount — regex is conservative).
- **No `SectionHeader` primitive exists.** Wave 2 adds it; Waves 3A–3E migrate.

## 2. Empty states

- 54 files with `border-dashed` containers, 53 of which do not import `ThemedEmptyState`.
- `COPY.empty` already provides 7 presets: `notes`, `flashcards`, `quizzes`, `mocks`, `achievements`, `revision`, `graph`, `generic`.
- **Action:** Wave 3 sweep replaces the largest offenders route-by-route.

## 3. Loaders

- 48 files import `Loader2` directly for full-panel loading, while `ThemedLoader` is used in only 1 file (its own definition).
- `ThemedLoader` supports 6 silhouettes: `notebook`, `id-card`, `passport`, `book-stack`, `graph`, `timeline`.
- **Action:** map each Loader2 site to a themed loader kind; keep `Loader2` only inside `<Button disabled>` spinners.

## 4. Stat / metric cards

- `AppMetricCard` and `AppStatGrid` exist in `src/components/app/ui/`.
- Preliminary scan shows large-number + muted-caption patterns in Profile, Exam Hub stats, Mock Tests analytics, Weekly Report — none of which import `AppMetricCard`.
- **Action:** Wave 2 introduces `StatTile` (or aliases to `AppMetricCard`); Wave 3C migrates Exam Hub + Mock analytics.

## 5. Timeline items

- `journey.tsx`, `timeline.tsx`, `weekly-report.tsx`, `raman.history.tsx`, and profile passport all render dot + line + label patterns independently.
- **Action:** extract `TimelineItem` primitive in Wave 2; Wave 3A migrates Profile/Identity, Wave 3D migrates Raman history.

## 6. Badges & chips

- ShadCN `Badge` is available, but multiple surfaces render `<span class="rounded-full px-2 py-0.5 text-xs …">` inline (search, filters, exam chips, raman suggested actions).
- **Action:** Wave 3 sweep replaces inline chips with `<Badge variant="…">` variants. If a new variant is needed, add it to the shared badge, don't fork.

## 7. Context bar

- `UniversalContextBar` used in **1** file.
- Missing on: reader (`read.$noteId.tsx`, `classroom.$chapter.tsx`), notes, flashcards, quiz, pyqs.session, exam-studio, revision-pack, workspace.
- **Wave 3 batch B/C:** add to each workspace route.

## 8. Identity surface

- `StudentIdentity` used in **2** files (sidebar + own file).
- Should also appear on: profile header, exam-hub top bar, dashboard top strip, weekly-report cover.
- **Wave 3A:** propagate.

## 9. Learning Compass

- `LearningCompass` used in **2** files.
- Should also appear on: home dashboard hero (compact), classroom index (sidebar), study-hub (inline), workspace (dock).
- **Wave 3B/E:** propagate.

## 10. Error handling

- No shared `<ErrorState kind=… onRetry=…>` component.
- Every route hand-rolls its own catch UI (or shows nothing).
- **Wave 2:** ship `src/lib/errors.ts` + `<ErrorState>` backed by `ThemedEmptyState` styling.

## 11. Nova ↔ Raman leftovers

Historical "Nova" references still live in:

- `src/routes/api/ai/chat.ts`
- `src/lib/raman-bus.ts`
- `src/components/ai/study-workspace.tsx`
- `src/components/ai/study-layer.tsx`

Not user-visible (internal identifiers / API strings), but worth aliasing in Wave 4 DX cleanup.

## Summary

11 duplication classes identified. Every one is fixable with **existing** primitives + 3 small new ones (`SectionHeader`, `TimelineItem`, `ErrorState`) — no framework work needed.
