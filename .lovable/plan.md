
## Scope

This is a big refactor. The current `/ai/notes` route is a 1,896-line full workspace (generation, uploads, editor, PDF export, etc.). The current `/notes` is a thin list that just points to `/ai/notes`. The goal: `/notes` becomes the premium dashboard AND the entry point to the workspace; `/ai/notes` redirects. All "AI Notes" wording goes away.

## Architecture

Keep behaviour, move code:

```text
src/features/notes/
  dashboard/
    NotesDashboard.tsx          new premium dashboard (hero + sections)
    HeroBoard.tsx               animated notebook/paper/sticky/pencil scene
    ContinueLearning.tsx        2–3 recent note cards w/ progress + time
    QuickActionsGrid.tsx        8 colored animated action cards
    RecentPreviewCard.tsx       "Latest 3 → See All" card
    NotesSidebar.tsx            Recent (3) · Pinned · Favorites · Collections · See All
    hero-scene.css              subtle emerald/lime accent motion
  workspace/
    NotesWorkspace.tsx          extracted from current ai.notes.tsx (unchanged behaviour)
    ...supporting modules moved out of the route file
  actions.ts                    action registry powering QuickActionsGrid
  index.ts
```

Routes:
- `src/routes/_authenticated/notes.tsx` → renders `NotesDashboard`. `/notes/new`, `/notes/library`, `/notes/workspace` reachable via query params (`?view=workspace`, `?action=upload-pdf`, …) so we don't need a new route tree; the existing workspace mounts inside the same page when `?view=workspace` is set. This keeps every existing deep link working and requires zero route-tree churn beyond one file.
- `src/routes/_authenticated/ai.notes.tsx` → replaced with a `beforeLoad` permanent redirect to `/notes` preserving search params.

## Dashboard content

- Warm white bg (`bg-canvas-bg`), emerald/lime accents only, no purple, no gradients beyond tiny accent glows.
- Hero: `Study Notes` / `Everything you've learned, organized beautifully for revision.` · CTAs `New Note` (opens workspace with generate dialog) + `Browse Library` (opens library view). Animated board: floating notebook, ruled paper, sticky notes, highlighter, pencil, bookmark, index card — Framer Motion 4–8s loops, motion-safe gated.
- Continue Learning: 2–3 most-recent `study_notes` rows → title · subject · reading progress bar · est. reading time (word count / 220 wpm) · relative last-opened · Continue.
- Quick Actions grid: 8 cards (Topic, PDF, PPT, DOCX, Image, YouTube, Website, Raman) each with its own accent tint, icon animation on hover.
- Recent Notes preview card: single elegant card with the latest 3 rows and `See All →` link.
- Sidebar (desktop, collapsible): Recent Notes (max 3), Pinned, Favorites, Collections, See All Notes.

## Wiring & cleanup

- Replace every `/ai/notes` link with `/notes` (search shows ~80 files: sidebars, mobile nav, universal search, dashboard shortcuts, quick actions, Raman surfaces, feature registry, Ask-Raman inline artifacts, etc.). Batch with `rg -l "/ai/notes"` + `sed`.
- Rename every user-facing "AI Notes" / "AI note" string to "Notes" / "Note" in copy files (`microcopy`, `ai-microcopy`, hero presets, feature registry, pricing page, empty states, capability registry).
- `src/lib/ai-notes/*` internals stay (they're the generation engine); only public labels change. `notes-workspace.ts`, `smart-notes/*`, `notes-content-bus.ts` unchanged.
- Add TS-clean redirect route; run `tsgo` and fix any breakage from removed exports.

## Non-goals / preserved

- All generation, upload, editor, PDF export, autosave, versioning, sync, and Raman hooks keep working — the workspace code is moved, not rewritten.
- `/read/$noteId` reader untouched.
- No schema changes; still reads `study_notes` via existing supabase client.

## Risk notes

- 80+ files reference `/ai/notes` or "AI Notes"; the batch replace is mechanical but I'll spot-check sidebar / mobile-nav / feature-registry / universal-search after.
- The workspace file is large; moving it wholesale under `src/features/notes/workspace/` requires updating its own relative imports — done as a single move + import-path pass.
- If any consumer imports from `src/routes/_authenticated/ai.notes.tsx` directly (they shouldn't; routes aren't a public API), I'll surface that in the TS pass.

Confirm and I'll ship it end-to-end.
