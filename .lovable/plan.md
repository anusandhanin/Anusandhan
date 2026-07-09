## Slice 8 — Sequenced Polish Plan

I'll deliver Slice 8 across **5 focused turns**. Each turn is self-contained, typechecked, and visibly improves the desktop experience without touching mobile layouts or business logic.

### Turn 1 — Design Tokens + Motion Foundation
Establish the shared vocabulary every later turn depends on.
- Audit `src/styles.css`: add missing semantic tokens (elevation shadows `--shadow-card/-hover/-pop`, `--radius-card`, `--gradient-surface`, `--motion-fast/base/slow`, `--ease-standard/emphasized`, `--ring-focus`).
- Add reusable utilities via `@utility`: `.card-elevated`, `.card-hover`, `.focus-ring`, `.motion-safe-fade`.
- Grep for hardcoded hex/rgb/`text-white`/`bg-black`/`shadow-[…]` in workspace components and replace with tokens.
- Standardize animation durations to 150–250ms with one easing curve.

### Turn 2 — WorkspaceCard Unification
Make every card look like it came from one team.
- Refactor `src/components/workspace/card.tsx` to enforce: identical header spacing, padding, hover elevation, border, context-menu slot, action alignment, typography scale.
- Add first-class `loading` (skeleton) and `empty` (illustration + CTA) props so every consumer gets consistent states for free.
- Sweep Dashboard / Exam Hub / Classroom / Raman / Studio card usages to drop bespoke padding/shadow overrides.

### Turn 3 — Microinteractions + Loading/Empty/Error States
Add polish without distraction.
- Count-up KPI numbers, progress-ring draw-in, FAB expand easing, badge pop-in, hover-reveal secondary actions.
- Shared `<WorkspaceSkeleton />`, `<WorkspaceEmpty />`, `<WorkspaceError />` primitives with retry + AI-troubleshoot slots.
- Replace ad-hoc "Loading…" / blank containers across workspaces.

### Turn 4 — Dark Mode + Responsive Audit
- Sweep dialogs, popovers, dropdowns, tooltips, tables, scrollbars, PDF viewer, markdown, charts, split panes for light-theme artifacts (hardcoded `bg-white`, `border-gray-*`, `text-black`).
- Tune breakpoints: ≥1440 wider card density, 1024–1439 collapsible context panel, tablet/mobile parity check via Playwright screenshots.

### Turn 5 — A11y, Performance, Visual QA
- Keyboard order, focus rings, ARIA labels on icon buttons, `prefers-reduced-motion` gate on new animations.
- `React.lazy` for heavy workspace panels, `memo` on card grids, virtualize long lists in Studio library rail.
- Final Playwright sweep: Dashboard, Exam Hub, Classroom, Raman, Studio in light+dark at 1440/1280/1024 — screenshot diff for alignment, overflow, sticky/z-index issues.

### Technical Notes
- No changes to APIs, routes, loaders, mobile layouts, or `src/routeTree.gen.ts`.
- All new tokens live in `src/styles.css` under `@theme` / `@utility` (Tailwind v4).
- Verification each turn: `tsgo` typecheck + targeted Playwright screenshot of the affected workspace.

Approve to start with **Turn 1 (Design Tokens + Motion Foundation)**.