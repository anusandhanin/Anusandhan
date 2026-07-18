# Experience System — UI Primitive Consolidation

Companion to `docs/experience-system.md` and `docs/experience-system-migration.md`.
This document is the **single source of truth for which shared primitive owns
which UI pattern**. If a pattern is listed here, do not hand-roll a new
implementation — import the canonical primitive. No new primitives for these
patterns are permitted.

Layer boundaries (kept intentionally, not consolidated):

| Layer            | Barrel                          | Scope                                    |
| ---------------- | ------------------------------- | ---------------------------------------- |
| Canvas           | `@/components/canvas`           | Authenticated / product pages            |
| System           | `@/components/system`           | Cross-cutting platform primitives (empty, loading, error, stat, timeline, section header, context bar) |
| shadcn UI        | `@/components/ui/*`             | Low-level unstyled primitives (Button, Dialog, Sheet, Drawer, Tabs, Badge, Input, Tooltip, Skeleton, …) |
| App (deprecated) | `@/components/app/ui`           | Legacy `App*` aliases — do not import in new code |

## Canonical map — one implementation per pattern

| Pattern                          | Canonical                                                     | Notes |
| -------------------------------- | ------------------------------------------------------------- | ----- |
| Primary / ghost action button    | `PrimaryButton`, `GhostButton` (`@/components/canvas`)        | One primary per screen. |
| Low-level unstyled button        | `Button` (`@/components/ui/button`)                           | Use only when Canvas buttons do not fit. |
| Page container / shell           | `PageCanvas` (`@/components/canvas`)                          | Every authenticated route. Never hand-roll `max-w-*` wrappers. |
| Page hero (title / lede / CTA)   | `PageHero` (`@/components/canvas`)                            | One per page. No decoration. |
| Section header (in-page)         | `SectionHeader` (`@/components/system`)                       | Replaces every `flex items-center justify-between + h2/h3`. |
| Section rhythm block             | `Section` (`@/components/canvas`)                             | Optional eyebrow + heading + body. |
| Eyebrow label                    | `Eyebrow` (`@/components/canvas`)                             | The only uppercase micro-label. |
| Action / launcher card           | `ActionCard` (`@/components/canvas`)                          | Rare. Only for primary launchers. |
| Content surface (borderless)     | `Surface` (`@/components/canvas`)                             | Prefer over shadcn `Card` on canvas pages. |
| Metric / KPI tile                | `StatTile` (`@/components/system`)                            | Legacy: `AppMetricCard`. |
| Metric grid host                 | `AppStatGrid` (`@/components/app/ui`)                         | Retained — auto-fit grid, no visual identity. |
| Timeline item (dot + line + label) | `TimelineItem` (`@/components/system`)                      | Replaces per-route timeline dots. |
| Chip / small pill                | `Chip` (`@/components/canvas`)                                | Product-tone chips. |
| Badge (semantic tag)             | `Badge` (`@/components/ui/badge`)                             | Extend variants on the shared badge, never fork. |
| Divider                          | `SoftDivider` (`@/components/canvas`)                         | Whitespace preferred. |
| Empty state (illustrated)        | `ThemedEmptyState` (`@/components/system`)                    | Uses `COPY.empty` presets. |
| Empty state (plain, on canvas)   | `EmptyState` (`@/components/canvas`)                          | For canvas pages without a preset. |
| Loading — full panel silhouette  | `ThemedLoader` (`@/components/system`)                        | Never `<Loader2>` on a page body. |
| Loading — layout-stable skeleton | `CanvasSkeleton*` (`@/components/canvas`)                     | Lists / grids / rows. |
| Loading — button spinner         | `Loader2` (`lucide-react`)                                    | Only inside `<Button disabled>`. |
| Error surface                    | `ErrorState` (`@/components/system`)                          | Every `catch` renders this. `classifyError()` picks a `kind`. |
| Universal context bar            | `UniversalContextBar` (`@/components/system`)                 | Above workspace content. |
| Contextual intelligence panel    | `ContextualIntelligencePanel` (`@/components/context-panel`)  | Desktop right rail + mobile sheet. |
| Dialog                           | `Dialog` (`@/components/ui/dialog`)                           | shadcn primitive. |
| Sheet                            | `Sheet` (`@/components/ui/sheet`)                             | Right-rail overlays / mobile drawers. |
| Drawer                           | `Drawer` (`@/components/ui/drawer`)                           | Bottom sheets. |
| Tabs                             | `Tabs` (`@/components/ui/tabs`)                               | shadcn primitive. |
| Search input                     | `AppSearch` (`@/components/app/ui`)                           | Retained — one implementation, canvas-neutral. |
| Filter bar                       | `AppFilters` (`@/components/app/ui`)                          | Retained — one implementation. |
| Toolbar row                      | `AppToolbar` (`@/components/app/ui`)                          | Retained. |
| Floating AI composer / assistant | `FloatingRamanAssistant` (`@/components/raman-everywhere`)    | One instance globally, mounted by `AppShell`. |
| AI action bar (inline)           | `AIActionBar` (`@/components/raman-everywhere`)               | The only inline AI action row. |
| Typography — display/heading/body/caption | `Display`, `Heading`, `Body`, `Caption` (`@/components/canvas`) | The only four text levels on the canvas. |

## Deletions this pass

- `src/components/marketing/ui/` — removed. `MarketingCard`, `GlassSurface`, and
  a competing `SectionHeader` had **zero consumers** (`rg` across `src/` and
  `tests/`), yet each duplicated a canonical: `Surface` / `ActionCard`,
  bespoke floating nav styles, and `system/SectionHeader`. Deleting the folder
  removes the second `SectionHeader` implementation from the tree.

## Deprecated barrels (kept for backwards compatibility, do not extend)

- `@/components/app/ui` — every export has a canonical replacement listed
  above. New code MUST NOT import from this barrel. Existing consumers
  continue to render; sweep opportunistically.
- Direct `<Loader2>` on page bodies — legacy. Replace with `ThemedLoader` or a
  `CanvasSkeleton*` when touching the file for other reasons.
- Hand-rolled `border-dashed` empty containers — legacy. Replace with
  `ThemedEmptyState` (`kind` preset) or `EmptyState` (canvas).
- Inline `<span class="rounded-full px-2 py-0.5 text-xs …">` chips — legacy.
  Replace with `Chip` (canvas tone) or `Badge` (semantic).

## Enforcement

- ESLint already blocks `@/components/app/ui` from new imports (see
  `docs/visual-language-v1.md`).
- The canonical map above is the reviewer's checklist. A PR that adds a
  bespoke section header, empty state, loader, stat tile, timeline item, or
  error surface **fails review** — cite this document and swap for the
  canonical.

## Migration policy

- Pages already using a canonical primitive are **not touched**.
- Pages using a deprecated pattern are migrated opportunistically when
  they are edited for other reasons. No global rewrite pass — the goal is
  zero visual change, so incremental migration under real edit traffic
  is the safer path.

## Verification

- Typecheck: clean after the `marketing/ui` deletion (no importers).
- Visual parity: unchanged — the deleted primitives had no consumers, and
  no other file was modified.

