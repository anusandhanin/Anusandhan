# Infographics Studio — Phase 6: Polish, Premium UX & Delight

Phase 6 does **not** add another major subsystem. It hardens every touch
point of the studio so it feels intentional, beautiful, fast, and
delightful.

All modules live in `src/features/infographics/polish/*` and are
tree-shakable. Consumers import per surface, e.g.:

```ts
import { polish } from "@/features/infographics";
// or
import * as motion from "@/features/infographics/polish/motion";
```

## Modules

| Module | Purpose |
| --- | --- |
| `onboarding/` | 5-step first-time experience (Welcome → Demo → Exam → Subjects → First generation). Skippable. Persisted in `localStorage`. |
| `empty-states/` | Subject-aware bundles (Biology, History, Physics, Polity, Economy, default) with 3 curated example seeds. |
| `motion/` | `<250ms` motion primitives (`fade`, `scale`, `slide`, `morph`, `shimmer`) with automatic `prefers-reduced-motion` handling. |
| `skeletons/` | Meaningful skeleton descriptors for template cards, editor canvas, timeline blocks, library. |
| `icons/` | Subject / exam / action icon resolvers using `lucide-react`. No emoji. |
| `templates-meta/` | Difficulty, best-for, study time, popular badge, recently-used registry. |
| `recommendations/` | Signal-based suggestions (planner, mocks, weak topics, reader, learning memory). |
| `confidence/` | Raman recommendation surface with % confidence, reason, alternatives. |
| `preview/` | Live preview spec: real typography, icons, arrows, labels. |
| `context-menu/` | Right-click actions (duplicate, group, lock, hide, forward/back, convert, beautify, ask Raman, delete). |
| `command-palette/` | `Cmd/Ctrl+K` registry with fuzzy scoring across templates, actions, insert, Raman, export, theme, collections. |
| `shortcuts/` | Single source of truth for editor shortcuts and their docs. |
| `tokens/` | Spacing, radius, elevation, duration, typography, button height, icon size tokens. |
| `errors/` | Empathetic error classification (network, quota, offline, conflict, unauthorized, server, unknown) with primary + secondary recovery actions. |
| `success/` | Milestones (`first-infographic`, `tenth-infographic`, `first-export`, `first-print`, `study-100-min`) with XP + confetti hints. |
| `tips/` | Context-aware, self-dismissing smart tips. |
| `recent/` | MRU rings for themes, palettes, visual types, templates, subjects. |
| `perf/` | Budgets (`<2s` initial load, `<300ms` editor open, 60 FPS canvas, `<150ms` theme switch, autosave background-only) with `mark()` / `measure()`. |
| `a11y/` | DOM audit + WCAG AA contrast helpers. |
| `analytics/` | Typed events for wizard funnel, template picks, editor edits, exports, study outcomes. |
| `audit/` | Final production checklist runner returning a pass/fail report. |

## Performance budget

Defined in `polish/perf` and enforced by the shared timer. Any surface
that exceeds its budget fires an observer event so dev overlays can
surface the regression without crashing production.

## Accessibility

`polish/a11y` provides a runtime audit that lists missing labels,
untagged images, and contrast failures. Combined with `motion`'s
reduced-motion handling and `shortcuts` documentation, the studio can
be operated keyboard-only.

## Extension points

Everything in this phase is additive: no route contracts changed, no
existing module rewritten. Later phases can register new commands,
milestones, empty-state bundles, tips, and templates without editing
this documentation.
