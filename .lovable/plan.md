# Anusandhan 1.0 — Product Readiness Audit Plan

This is a **quality pass**, not a feature pass. Everything is additive or a refactor of what already exists. No new routes, no new backend, no new user-facing capabilities.

Because the scope covers the whole app (dozens of routes, hundreds of components), I will execute it in **four sequential waves** rather than touching everything in one turn. Each wave ends with a typecheck + spot-check verification before the next begins. You can stop after any wave and ship.

---

## Wave 1 — Foundations & Audit Report (no user-visible change)

Purpose: establish the baseline, produce the artefacts every later wave depends on.

1. **Inventory scan** — enumerate every authenticated route, every "card / header / empty state / loader / badge / chip / button variant" implementation, and every place a shared primitive already exists but isn't used. Output → `docs/audit/inventory.md`.
2. **Design-token & motion audit** — grep for hardcoded colors (`text-white`, `bg-[#…]`, `text-gray-*`), raw `transition-*` durations, and one-off keyframes. Output → `docs/audit/design-drift.md` with file:line list.
3. **Duplicate-primitive map** — list every local re-implementation of: section header, stat card, empty state, loader, timeline item, badge, chip, breadcrumb, dialog wrapper. Output → `docs/audit/duplicates.md`.
4. **Terminology lint** — scan copy for synonym drift (e.g. "Study Notes" vs "Notes", "Learning Journey" vs "History", "Raman" vs "Nova/Mentor"). Output → `docs/audit/copy-drift.md`.
5. **Release checklist scaffold** — `docs/audit/RELEASE-1.0.md` with all 15 gates as checkboxes, seeded from the scans above.

Deliverable: five audit docs. Zero code changes to `src/`.

---

## Wave 2 — Additive Primitives & Shared Language (small, safe additions)

Only added if scans in Wave 1 show ≥3 duplicated implementations. Each is a thin wrapper around what already exists in `src/components/system/`, `src/components/app/ui/`, and `src/lib/`.

- `SectionHeader` primitive (title + eyebrow + actions slot) — used everywhere pages currently hand-roll `<div className="flex items-center justify-between"><h2>…</h2>…</div>`.
- `StatTile` primitive — unifies `app-metric-card`, exam-hub stat blocks, profile stat rows.
- `motion-tokens.ts` — export duration/easing constants (`DURATION.fast|base|slow`, `EASE.standard|emphasized`) and matching Tailwind utility class names, so every animation uses the same numbers. Existing `motion-fx-*` utilities are re-exported.
- `useRestoreScroll(key)` + `useWorkspaceContinuity()` hooks — persist scroll, selected tab, filter state per route into `sessionStorage` (state continuity gate, additive, no store changes).
- `errors.ts` — one `formatError(err)` + `<ErrorState kind="offline|api|permission|ai|expired" onRetry/>` component that standardizes every catch block's UI. Backed by existing `ThemedEmptyState` styling.

Each primitive ships with a short `docs/design-system/<name>.md` usage example.

---

## Wave 3 — Migration Sweep (the actual refactor)

Route-by-route, replace local implementations with the shared primitives. Batched by area to keep diffs reviewable:

1. **Profile + Identity** surfaces (already the most polished — easiest win).
2. **Classroom / Reader / Notes / Flashcards / Quiz** workspaces — apply `UniversalContextBar`, `LearningWorkspaceController`, `SectionHeader`, `StatTile`, standardized empty/loader/error states, restore-scroll hook.
3. **Exam Hub / Mock Tests / PYQ / Analytics** — same migrations; also unify metric formatting so XP/streak/mastery/readiness read identically to Profile.
4. **Raman surfaces** (tutor / mentor / planner / insights) — align headers, suggested-action chips, empty states.
5. **Site chrome** (sidebar, top bar, bottom nav, breadcrumbs, notifications, quick actions) — motion tokens, focus rings, 44×44 tap targets, ARIA labels on icon-only buttons.

For each area: run typecheck, spot-check preview at desktop + mobile viewport, tick the matching gate in `RELEASE-1.0.md`.

---

## Wave 4 — Cross-Cutting Gates (a11y, perf, mobile, security, docs)

1. **Accessibility** — icon-only-button `aria-label` sweep, single `<main>` per route, heading order, `h-dvh` swap, contrast tokens, `prefers-reduced-motion` respect in shared motion tokens.
2. **Performance** — `React.memo` on hot ticker/graph components, `useMemo` around recommendation lists, lazy-load heavy panels (charts, 3D scenes) via `React.lazy`, dedupe React-Query keys, drop unused imports.
3. **Mobile pass** — verify each authenticated route at 375px: overflow, drawer behavior, chart readability, bottom-nav clearance, keyboard overlap.
4. **Security & privacy pass** — confirm no service-role usage in client bundle, no PII in `localStorage` beyond the Supabase session, no secrets in exported artefacts; document findings.
5. **Docs** — `docs/design-system/README.md` index covering: shared components, hooks, design tokens, motion tokens, Student Identity, Learning Compass, Workspace Controller, system primitives, keyboard shortcuts. Each entry links to an example.
6. **DX cleanup** — remove dead files flagged by the Wave 1 duplicate map, collapse duplicate utility functions, add barrel exports for `system/`, `identity/`, `intelligence/`.
7. **Final release checklist** — tick every gate in `RELEASE-1.0.md`; anything unticked becomes a follow-up issue in `CHANGELOG.md`.

---

## What I will NOT do

- Add new features, pages, routes, or backend tables.
- Redesign any existing surface.
- Change the information architecture or navigation graph.
- Rename user-facing concepts (Classroom, Exam Hub, Raman, Academic Passport stay as-is).
- Migrate away from any current library.

## Suggested first step

Approve this plan and I'll run **Wave 1** end-to-end in the next turn (audit scans + five docs, zero code changes). That alone will surface concrete numbers — "42 hardcoded colors across 18 files", "11 bespoke section headers", "6 duplicate empty states" — and let us decide how aggressive Waves 2–4 should be.
