# Anusandhan Visual Language v1.0

_Frozen: RC5. This document is the single source of truth for Anusandhan's
UI. It supersedes every prior "phase" or "RC" prompt._

## Design Covenant

> Anusandhan evolves through its design system, never through isolated page
> redesigns.

Before shipping any UI, every contributor must answer three questions:

1. Can this be built with existing primitives?
2. Can this fit within the current visual language?
3. Can an existing surface absorb this capability?

Only if **all three answers are no** may a new primitive be proposed.

## Design principles

- **Warm canvas, always.** Pages open on `bg-canvas-bg`. Never `bg-background`
  or `bg-card` for chrome.
- **Whitespace before borders.** Space is the default separator. Borders and
  hairlines are the exception, not the rule.
- **One primary CTA per screen.** Every other action is ghost or a link.
- **Four type levels only.** `Display` / `Heading` / `Body` / `Caption`.
- **Never nest cards.** Grouping is `<Surface>`; primary interaction is
  `<ActionCard>`; both are borderless by default.
- **Identity through content, not chrome.** The desk, notebook, mission board,
  mentor, journal, and bookshelf all share the canvas — their character lives
  in copy, accent color, and hero rhythm.

## Canonical primitives

Import from `@/components/canvas` only. This list is closed.

| Primitive | Purpose |
|---|---|
| `PageCanvas` | Root of every authenticated page. Applies warm background + rhythm. |
| `PageHero` | Display header: eyebrow, title, description, single primary action. |
| `Section` | Titled vertical block inside a canvas. |
| `Surface` | Borderless tinted grouping container. |
| `ActionCard` | Ring-1 interactive card for primary launchers. Never nested. |
| `PrimaryButton` | Single dominant action per screen. Pill. |
| `GhostButton` | Every other action. |
| `Chip` | Accent-tinted pill (`--a-*` tokens) for status, tags, filters. |
| `Eyebrow` | Micro-label above a title. |
| `SoftDivider` | Whisper-quiet rule. Prefer whitespace first. |
| `EmptyState` | Warm, actionable empty view. |
| `CanvasSkeleton` / `CanvasSkeletonList` / `CanvasSkeletonGrid` | The only page-body loading surface. |
| `Display` / `Heading` / `Body` / `Caption` | The four type levels. |

## Typography system

- **Display** — hero titles only, one per page.
- **Heading** — section titles.
- **Body** — default reading text.
- **Caption** — metadata, timestamps, secondary labels.

Never write raw `text-2xl`, `text-3xl`, `text-4xl`, `font-bold`, or
`font-heading` as page chrome. These utilities remain valid inside markdown
renderers, code editors, and third-party embed containers.

## Spacing system

The 8-point ladder. **No arbitrary values on page chrome.**

`2 / 4 / 6 / 8 / 12` (Tailwind units → 8 / 16 / 24 / 32 / 48 px).

## Motion vocabulary

- **Duration** ≤ 250 ms.
- **Easing** — `ease-out` on enter, `ease-in` on exit.
- **Transforms** — fade, soft scale (0.98 → 1), gentle slide (≤ 8 px). Nothing
  else.
- **No bounce, no spring overshoot, no elastic.**
- Every animation must include the `motion-reduce:*` twin
  (`motion-reduce:animate-none`, `motion-reduce:transition-none`) so
  `prefers-reduced-motion` is honored automatically.

## Color philosophy

- Chrome uses canvas tokens: `--color-canvas-bg`, `--color-canvas-bg-alt`,
  `--color-canvas-ink`, `--color-canvas-ink-soft`, `--color-canvas-hairline`.
- Accents come from the `--a-*` palette: lime, orange, cyan, blue, coral,
  yellow, emerald, indigo, lavender. One accent per surface.
- Muted text on migrated pages is `text-canvas-ink/60`, not
  `text-muted-foreground` (which is retained for shadcn dialog/popover
  internals).
- Never hardcode hex or Tailwind palette colors (`text-white`, `bg-black`,
  `#hex`) in page code.

## Loading language

One loading surface: `CanvasSkeleton*`. Layout-stable, warm-tinted, honors
`motion-reduce`, ships `role="status" aria-busy="true" aria-live="polite"`.

Page-body spinners (`Loader2`, custom rings) are prohibited on authenticated
routes. They remain valid inside buttons and inline actions where a skeleton
would be inappropriate.

## Empty states

Always `<EmptyState>`. Tone: warm, encouraging, actionable. Never "No data",
"Nothing here", "Empty", or any technical phrase.

## Accessibility rules

Canvas primitives ship semantic HTML and correct ARIA by default. Contributors
must additionally guarantee:

- Every icon-only button carries `aria-label`.
- Every route has exactly one `<main>` (provided by `PageCanvas`) and one
  `<h1>` (provided by `PageHero`).
- Heading levels do not skip.
- Interactive targets are ≥ 44 × 44 px on mobile.
- Focus is always visible; never suppress `focus-visible`.
- Color is never the sole carrier of meaning.
- All animations honor `prefers-reduced-motion`.

## Contribution guidelines

1. **Compose first.** Build with the primitives above.
2. **No new primitives without a written proposal.** The proposal names the
   gap, the alternatives considered, and the migration for existing surfaces.
3. **No inline hex, no `!important`, no ad-hoc heading utilities.**
4. **Every PR that touches an authenticated route must lint clean.** The
   `no-restricted-imports` rule in `eslint.config.js` blocks the deprecated
   barrels — do not extend the allow-list.

## Deprecation policy

- `@/components/ui/page-primitives` — deprecated. Blocked by ESLint in
  authenticated routes except for a fixed allow-list.
- `@/components/app/ui/*` — deprecated. Same block, same allow-list.
- `@/components/ui/card` — permitted only inside dialog/modal/popover
  internals and third-party embed wrappers. Chrome usage must migrate to
  `Surface` / `ActionCard`.

The allow-list is monotonically shrinking. Files must be removed from it as
they migrate; adding a file to the allow-list requires explicit reviewer
approval.

## Migration policy

When migrating a legacy page:

1. Replace `PageShell` → `PageCanvas`; `PageHeader` → `PageHero`.
2. Replace `AppCard` / `AppPanel` / bespoke bordered divs → `Surface` or
   `ActionCard`.
3. Replace headings using `text-2xl font-bold` (as chrome) → `Heading`.
4. Replace `LoadingState` / `Loader2` on page body → `CanvasSkeleton*`.
5. Replace bespoke empty divs → `EmptyState`.
6. Remove the file from the ESLint allow-list.
7. Verify keyboard nav, focus, and `prefers-reduced-motion` still hold.

## Future primitive approval process

1. **Gap statement** — what existing primitive fails, with a screenshot.
2. **Alternatives** — three configurations tried before proposing new API.
3. **Migration** — the list of surfaces that will adopt it in the same PR.
4. **Docs** — an entry in this file plus `src/components/canvas/README.md`.
5. **Review** — approval from design system owners before merge.

## Enforcement summary

| Rule | Mechanism |
|---|---|
| No legacy chrome imports in authenticated routes | `no-restricted-imports` in `eslint.config.js` |
| No deprecated barrel imports in new code | Same rule; allow-list is closed |
| Canvas primitives are the only page composition surface | `src/components/canvas/README.md` |
| Motion, spacing, typography, color | This document + review |

## Release covenant

Visual Language v1.0 is **frozen**. Changes to canonical primitives require a
minor version bump and a migration guide. Changes to accents, spacing scale,
motion vocabulary, or type levels require a major version bump.

The goal, always, is a product that feels calm, coherent, and unmistakably
Anusandhan for years to come.
