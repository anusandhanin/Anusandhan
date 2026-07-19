## Phase 3 — Infographics Visual Editor

Extend the current editor into a three-panel visual workspace. The wizard, landing, and export paths stay intact. The existing `Editor` component in `src/routes/_authenticated/infographics.tsx` is replaced by a new modular `<StudioEditor>` that renders the same `Infographic` model, so no data migration is required.

### Approach

Ship as a self-contained module under `src/features/infographics/editor/`. The route file only changes at the mount point (swap `<Editor .../>` for `<StudioEditor .../>`). Existing PDF/SVG/Markdown/PNG export helpers move into `editor/export/` unchanged in behavior. The block model (`Block`, `BlockKind`, `THEMES`, `PALETTES`) is re-exported from a shared `editor/types` so both the route and editor keep one source of truth.

To keep this shippable in one pass, Phase 3 lands the **core workspace + AI panel + theme/palette/autosave engines + smart alignment**. Advanced items marked *(stub)* below get clean extension points but not full UI. This is called out so nothing feels broken.

### Architecture

```text
src/features/infographics/editor/
  StudioEditor.tsx              orchestrator (≤200 lines)
  Canvas/
    Canvas.tsx                  zoom, pan, grid, snap, guides
    BlockRenderer.tsx           renders one block by kind
    SelectionOverlay.tsx        marching-ants + resize handles
    AlignmentGuides.tsx         magnetic snap lines
  Toolbar/
    TopToolbar.tsx              undo/redo/zoom/theme/export/present
    QuickActions.tsx            floating Beautify/Compress/Add Icons
  Sidebar/
    LeftSidebar.tsx             tab host
    tabs/DocumentTab.tsx        pages + metadata
    tabs/LayersTab.tsx          block list, reorder, visibility
    tabs/AssetsTab.tsx          subject-aware icon library
    tabs/ShapesTab.tsx          shape library
    tabs/TemplatesTab.tsx       smart-section presets
    tabs/HistoryTab.tsx         version timeline
  Inspector/
    Inspector.tsx               contextual per-selection
    text-inspector.tsx
    card-inspector.tsx
    shape-inspector.tsx
  AI/
    RamanPanel.tsx              right sidebar
    actions.ts                  17 AI actions → prompts
    apply-ai-edit.ts            deterministic result → block patches
  Theme/
    theme-engine.ts             applies theme deltas across all blocks
    palette-engine.ts           swaps color tokens consistently
  Autosave/
    use-autosave.ts             debounced localStorage + versioning
    versions.ts                 snapshot / restore / diff
  Selection/
    use-selection.ts            single + multi
    use-snap.ts                 grid + alignment snap math
  Hooks/
    use-history.ts              undo/redo (max 50)
    use-hotkeys.ts              ⌘Z/⌘⇧Z/⌘D/Del/Space-pan/⌘S
    use-zoom.ts                 wheel + pinch + fit
  assets/
    subject-icons.ts            curated per-subject icon map
    shapes.ts                   shape SVG paths
  extension-points.ts           collab/comments/presence stubs
  types.ts                      shared editor types
  index.ts                      barrel
```

No file >300 lines. `Canvas.tsx` and `StudioEditor.tsx` are the largest.

### Feature scope this phase

Landing in Phase 3:
- Three-panel layout (280 / flex / 340) desktop; drawers on mobile.
- Canvas: zoom (25/50/75/100/150/200 + fit), wheel/pinch zoom, spacebar pan, grid, snap-to-grid, magnetic alignment guides, drag reposition, resize handles.
- Selection: single + multi (⇧click), keyboard nudge, duplicate, delete.
- Inspector: text (font, size, weight, alignment, color, spacing, lists, link, highlight) and card (radius, padding, shadow, border, background, opacity, gradient).
- Rich text: bold/italic/underline/strike, lists, code, superscript/subscript, KaTeX inline math via existing `katex` (already in tree? verified before adding).
- Layers panel with drag-reorder, show/hide, lock.
- Assets: subject-aware icon set (Biology/Chemistry/Physics/CS/History/Geography) using lucide subset + curated SVGs; no generic emoji.
- Shape library (18 shapes) as inserted blocks (`kind: "shape"`).
- Smart Sections: one-click transform of a section into Card / Timeline / Callout / Process / Comparison / Definition / Example / Exam Tip / Warning / Formula / Key Point.
- Theme Engine: switching theme rewrites typography scale, spacing, radius, shadow tokens across every block.
- Palette Engine: swaps `color`/`bg` per block using semantic role mapping (primary/secondary/accent/neutral).
- Auto Layout: Reorganize / Compact / Balanced / Poster / Study Sheet / Print Layout presets.
- Raman AI Panel: 17 actions listed in the brief, wired to the existing AI gateway server function used by the wizard. Scope selector: *Selection* or *Entire document*.
- Quick Actions floating bar: Beautify, Compress, Expand, Add Icons, Improve Typography, Increase Contrast, Improve Hierarchy, Generate Illustration.
- Autosave: debounced 800 ms → localStorage draft; unsaved-changes indicator; conflict detection on load.
- Version History: snapshot on Save; list with timestamp; Restore / Duplicate; Compare *(stub — opens diff placeholder)*.
- Print Preview: A4/A3/Letter + margins + ink-saver toggle, uses existing PDF pipeline.
- Hotkeys: ⌘Z ⌘⇧Z ⌘D Del ⌘S ⌘= ⌘- ⌘0 Space-pan ⌘A.
- A11y: focus rings, ARIA labels on every tool, `prefers-reduced-motion`, high-contrast palette variant.
- Performance: memoized `BlockRenderer`, virtualized layers list, debounced inspector writes, canvas transform via CSS `transform` (no re-render on pan/zoom).

Deferred with extension points only (documented in `extension-points.ts`):
- Real-time collab, comments, teacher review, presence, presentation mode, whiteboard mode, voice explanations, connector auto-routing between blocks (basic straight/orthogonal connectors ship; curved animated routing is stubbed), AI illustration generation (button routes to existing image-gen server fn where available; otherwise disabled with tooltip).

### Data model changes

Non-breaking additions to `Block`:
- `locked?: boolean`, `hidden?: boolean`, `z?: number`
- `role?: "primary" | "secondary" | "accent" | "neutral"` (drives palette engine)
- `shape?: ShapeId` when `kind === "shape"`
- `rich?: boolean` — when true, `content` is stored as sanitized HTML

Non-breaking on `Infographic`:
- `versions?: Array<{ id; ts; label?; snapshot: Block[] }>`
- `themeOverrides?: Partial<ThemeTokens>`

Migration: absent fields default; old infographics render unchanged.

### Route changes

`src/routes/_authenticated/infographics.tsx`:
- Line ~429: swap `<Editor .../>` for `<StudioEditor .../>` and remove the now-unused local `Editor` component + its helpers that migrate into `editor/`.
- Keep `emptyInfographic`, `TEMPLATES`, `THEMES`, `PALETTES` where they live; export them from a small shim so the editor module imports them without a circular dep.

### Explicit non-goals for this phase

- No backend persistence beyond localStorage (Cloud sync stays as-is via the existing route save path).
- No live multi-user editing.
- No comments UI.
- No presentation/whiteboard mode.
- No AI illustration generator UI beyond the action stub.

### Verification

- `tsgo --noEmit` green.
- Manually load an existing infographic → confirm blocks render, theme switch updates all, undo/redo works, autosave indicator toggles, export PDF still produces the same output.
- Playwright smoke: open `/infographics` → New → wizard → Generate → editor loads → toolbar visible → theme switch changes canvas → export PDF button clickable.

### Estimated size

~14 new files, ~2,400 net lines added, ~450 lines removed from the route file. One follow-up turn likely needed for polish once you exercise the UI.
