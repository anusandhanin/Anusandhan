# Anusandhan Experience System v1

Status: **Permanent**. This document is the source of truth for how every
screen in Anusandhan looks, feels, and is composed. It supersedes every
prior RC design brief and every per-page redesign note.

If a future feature disagrees with this document, the feature is wrong.
If this document is wrong, update it here first, then propagate — never
one page at a time.

---

## 1. The one-line principle

Anusandhan is **one connected learning operating system**. Navigating
from Home → Classroom → Exam Hub → Ask Raman → Profile — or into any
tool inside them (Reader, Notes, Flashcards, Quiz, Mind Maps, Mock
Tests, Resources, Analytics, Settings, Admin) — must never feel like a
visual reset. Same shell. Same rhythm. Same controls.

---

## 2. The shell (never redesigned, never hidden)

Every authenticated screen renders inside a single three-column shell:

```text
┌───────────────────────────────────────────────────────────────────────┐
│  TOP BAR  ── Home  Classroom  Exam Hub  Ask Raman  Profile   [user]   │
├────────────┬──────────────────────────────────────────┬───────────────┤
│            │                                          │               │
│  WORKSPACE │            CONTENT (focus)               │   CONTEXT     │
│  SIDEBAR   │       max-w 1500 (2xl: 1600)             │   PANEL       │
│  240 px    │       generous whitespace                │   (optional)  │
│            │                                          │               │
└────────────┴──────────────────────────────────────────┴───────────────┘
```

Owners (do not fork these):

| Region             | File                                          |
| ------------------ | --------------------------------------------- |
| Shell              | `src/components/site/desktop-shell.tsx`       |
| Top primary nav    | `src/components/site/desktop-sidebar.tsx`     |
| Workspace sidebar  | `src/components/site/workspace-sidebar.tsx`   |
| Context panel      | `src/components/site/desktop-context-panel.tsx` |
| Mobile chip rail   | `WorkspaceChipRail` in `workspace-sidebar.tsx` |
| Nav content        | `src/lib/navigation/workspace-nav.ts`         |

Rules:

- The **top bar** always shows Home, Classroom, Exam Hub, Ask Raman,
  Profile. Never replaced. Never hidden. Never restyled per route.
- The **workspace sidebar** changes only when the top bar selection
  changes. Inside a workspace, moving between tools does not swap the
  sidebar.
- The **content area** is the focus. Wide, calm, comfortable,
  never cramped. See spacing rules below.
- The **context panel** is optional per screen but, when present,
  is always the same primitive with the same collapse behaviour
  (`DesktopContextPanel`).

---

## 3. Per-workspace sidebars

`workspace-nav.ts` is the only place these are defined. Every entry
must resolve to a real route in `src/routes/_authenticated/*`. When
adding a new page, add it to the appropriate workspace group in that
file — do not invent a parallel nav.

Canonical groupings (labels may evolve; the shape is fixed):

- **Home** — Today's Mission · Continue Learning · Momentum · Community.
- **Classroom** — Study (Subjects, Reader, Notes, Flashcards, Quizzes,
  Mind Maps) · Plan & Revise · Resources · Ask Raman.
- **Exam Hub** — Prepare (Overview, PYQs, Mock Tests) · Perform ·
  Compete.
- **Ask Raman** — Conversations (New, History, Learning Memory,
  Uploads) · Coaching (Insights, Planner, Mentor, Command Center).
- **Profile** — You · Account (Settings, Billing) · Community ·
  Support · Admin (role-gated).

Deep links must survive route additions/renames; changes here require
updating `docs/v4/ia-inventory.md` in the same commit.

---

## 4. Context panels (right rail)

The right rail is **always context-aware** — never a dumping ground.
A screen either wires a purposeful panel or renders none.

| Workspace / tool | Panel content                                          |
| ---------------- | ------------------------------------------------------ |
| Home             | Recommendations · Bookmarks                            |
| Ask Raman        | History · Saved · Pinned                               |
| Reader           | Chapter Outline · Bookmarks · Highlights               |
| Notes            | Outline · Backlinks                                    |
| Flashcards       | Deck Progress · Mastery · Review Queue                 |
| Quiz             | Timer · Progress · Question Index                      |
| Mock Test        | Sections · Remaining Time · Review List                |
| Mind Maps        | Nodes · Filters                                        |
| Analytics        | Filters · Compare                                      |
| Settings         | (none — content area is enough)                        |
| Admin            | Audit · Filters (role-appropriate)                     |

Pass panels through `DesktopShell`'s `contextPanel` prop only. Never
render a floating custom right rail inside a route.

---

## 5. Design tokens (the only place values live)

All values live in `src/styles.css` under `@theme` / `@theme inline`.
Never hardcode colours (`bg-white`, `text-black`, `bg-[#...]`),
shadows, or radii in components.

Colour roles — semantic, calm, non-negotiable:

| Role         | Token                            | Notes                          |
| ------------ | -------------------------------- | ------------------------------ |
| Surface      | `--background` / `--surface`     | Neutral warm cream / paper.    |
| Ink          | `--foreground`                   | Near-black on light, warm.     |
| Primary      | `--primary` (blue)               | The one action colour.         |
| Success      | `--success` (green)              | Completion, positive delta.    |
| Hint         | `--warning` (amber)              | Advisory, non-blocking.        |
| Destructive  | `--destructive` (red)            | Delete, irreversible.          |
| Muted        | `--muted` / `--muted-foreground` | Secondary text, chrome.        |
| Brand accent | `--brand` / `--brand-soft`       | Active nav state only.         |

Forbidden in components (system-wide):

- Purple / violet / indigo as UI colour (accents allowed only inside
  the `--a-*` illustration palette for infographics / mind maps).
- Gradients used as background chrome (`from-primary to-primary-glow`,
  etc.). Gradients are allowed only inside `<Hero>` in the canvas
  primitives and inside dedicated illustration components.
- Glow effects. The `ambient-glow` utility is a **no-op** as of this
  spec — do not add new glow keyframes.
- "AI-styling" cues: neon pulses, iridescent chrome, rainbow borders.

Spacing rhythm — one scale, comfortable:

- Section: `--space-section` (clamp 1.25 → 2.25rem).
- Stack: `--space-stack` (clamp 0.75 → 1.25rem).
- Content max width: **1500 px** (2xl: **1600 px**), gutters `px-4 xl:px-6`.
- Prose column inside content: **720–800 px** (Classroom / Reader).

Radii — one family:

- Cards & surfaces: `--radius-card` (1rem).
- Buttons & inputs: `--radius` (0.875rem).
- Pills: `--radius-pill` (999px).

Shadows — one family:

- Resting card: `--shadow-card`.
- Hover card: `--shadow-card-hover`.
- Popovers & sheets: `--shadow-pop`.

Typography — one scale:

- Display / hero: `font-heading` (`Instrument Serif`), restricted to
  signature headlines. Never for chrome or captions.
- UI: system sans via `font-sans`.
- One type scale, driven by Tailwind's default `text-*` ramp. No
  route-level overrides.

Motion — calm:

- Easing: `--ease-calm`.
- Duration: 180–260ms for interaction; 400–600ms for entry.
- No infinite pulses, sparkles, or shimmering except `progress-live`
  on genuine progress bars.

---

## 6. Primitives (compose only from these)

Every page composes from `src/components/canvas/*`:

- `PageCanvas` — the outer content wrapper (max-width + rhythm).
- `PageHero` / `Hero` — the signature top-of-page block.
- `Section` — spacing between page regions.
- `Surface` — the one card language (radius, shadow, hover).
- `ActionCard` — clickable card variant of `Surface`.
- `Button`, `Chip`, `Divider`, `EmptyState`, `Skeleton`, `Eyebrow`,
  `Type` — the shared control set.

Deprecated (do not import in new code):

- `src/components/app/ui/app-card.tsx`
- `src/components/app/ui/app-panel.tsx`
- `src/components/app/ui/app-metric-card.tsx`
- `src/components/app/ui/app-toolbar.tsx`
- `src/components/app/ui/app-empty-state.tsx`
- `src/components/app/ui/app-stat-grid.tsx`
- `src/components/app/ui/app-filters.tsx`
- `src/components/app/ui/app-search.tsx`

ESLint blocks new imports of the deprecated set. Migrations happen at
the primitive layer, not per page.

Controls — one system:

- Buttons: shadcn `Button` (via canvas `Button`) with variants
  `default | secondary | ghost | destructive | link`. No route-level
  variants.
- Icons: `lucide-react`, sized `size-4` in dense chrome, `size-5` in
  content, `size-6` in hero.
- Inputs: shadcn `Input` / `Textarea` / `Select`. No hand-rolled
  inputs. No route-level `border` / `rounded` overrides.

---

## 7. Content-area rules

- One H1 per page, rendered by `PageHero`.
- Sections separated by `<Section>`, not by `mt-*` on siblings.
- Card grids: `grid gap-4 md:gap-5 xl:gap-6` — never invent new gaps.
- Text max width for reading: 65–75ch; use `max-w-prose` or the
  Classroom column width.
- Empty states use `EmptyState` — never a bare paragraph.
- Loading uses `Skeleton` — never a spinner in the content area.

---

## 8. Checklist for every new screen

Before merging a new route or a redesigned screen, verify:

1. Renders inside `DesktopShell` (via `_authenticated` layout). No
   custom shell, no floating sidebar, no route-local header.
2. Added to the correct workspace group in
   `src/lib/navigation/workspace-nav.ts`.
3. Composes from `src/components/canvas/*` only. No import from
   `src/components/app/ui/*` (deprecated).
4. No hardcoded colours, shadows, radii, gradients, or glows.
5. If it declares a right rail, it uses `contextPanel` on
   `DesktopShell` and the content matches the table in §4.
6. Head metadata set via TanStack `head()`: real title,
   description, og:title, og:description. `og:image` only at leaves
   with a meaningful cover.
7. Passes the audit — visually indistinguishable in rhythm, card
   language, and control set from any three sibling screens picked
   at random.

If any box is unchecked, the screen is not done.
