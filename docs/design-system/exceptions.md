# Intentional Exceptions Registry

_Design-system exceptions for Anusandhan 1.0 RC1._

Every component listed here has been **deliberately kept bespoke**. Do
not "standardize it away" without explicit product approval — each one
represents a signature experience or a data-density story that the
shared primitives cannot express without losing meaning.

Every exception still consumes the platform's shared foundation:
**color tokens** (`bg-card`, `text-foreground`, `text-muted-foreground`,
semantic accents), **motion tokens** (`MOTION.*`, `DURATION`, `EASE`),
**typography** (`font-heading`), **microcopy** (`COPY.terms.*`), and
**Radix / shadcn primitives** for accessibility. What is unique is the
_composition_, not the raw building blocks.

---

## Identity & Passport

### Student ID Hero (`src/components/identity/student-identity.tsx`)
- **Why unique**: Physical ID-card render on a colored gradient — the
  student's canonical portrait of themselves inside Anusandhan.
- **Shares**: motion tokens, typography, `COPY.terms.identity`.
- **Do not generalize**: A `<Card>` cannot express a passport-grade
  identity artefact; flattening it would collapse the "own your
  learning" narrative.

### Academic Passport (`AcademicPassportCard` in `profile.tsx`)
- **Why unique**: Multi-page turning-passport metaphor with stamps for
  milestones. Consumes bespoke gradients + rotation transforms.
- **Shares**: motion tokens, `COPY.terms.passport`, `ThemedLoader kind="passport"`.
- **Do not generalize**: The stamps and page-turn are product-defining
  gamification affordances.

---

## Reader & Workspace

### Reader Canvas (`src/components/reader/**`)
- **Why unique**: Long-form reading surface with annotations,
  highlighting, TOC, adaptive typography, and Raman inline actions.
- **Shares**: motion tokens, `useRestoreScroll`, `ErrorState`,
  `ThemedLoader kind="notebook"`.
- **Do not generalize**: A shared `<Article>` cannot host the annotation
  gutter, adaptive font sizing, and coach overlays without losing the
  focused reading atmosphere.

### Workspace Split Layout (`src/components/classroom/workspace-shell.tsx`,
`src/lib/study-workspace/**`)
- **Why unique**: Multi-panel dockable desk with presets, undo/redo,
  and persistence. Nothing else in the app manages multi-panel state.
- **Shares**: motion tokens, `SectionHeader` inside panels, shared
  panel primitives.
- **Do not generalize**: This is a bespoke Learning OS surface; a
  generic split view would strip the preset/history logic.

### Raman Panel (`src/components/raman/**`)
- **Why unique**: Streaming, tool-invoking mentor surface with citations,
  suggested actions, and working memory. Has its own layout language.
- **Shares**: motion tokens, `SectionHeader`, `ErrorState`,
  `COPY.terms.raman|mentor|tutor`.
- **Do not generalize**: A generic chat wrapper would lose the coaching
  header, citation gutter, and next-actions rail.

---

## Mock Test Studio

### Mock Analytics Visualizations (`src/components/mock-tests/studio/analytics/**`)
- **Why unique**: Composite visualisations — trend chart, performance
  radar, blueprint health, question-difficulty heat, momentum tracker.
- **Shares**: color tokens, `COPY.terms.analytics|readiness|accuracy`,
  motion tokens.
- **Do not generalize**: The radar and blueprint charts are the
  product's readiness story. `StatTile` is used for headline KPIs
  only.

### Readiness Card (`src/components/mock-tests/studio/dashboard/readiness-card.tsx`)
- **Why unique**: Radial gauge with dashoffset animation. Not a
  "stat + delta" tile.
- **Shares**: `stroke-muted` / `stroke-indigo-500` tokens, motion tokens
  (transition duration on `stroke-dashoffset`), `COPY.terms.readiness|percentile`.
- **Do not generalize**: `StatTile` cannot render a gauge — the ring
  encodes progress toward exam readiness at a glance.

### Question Navigator / Palette (`src/components/mock-tests/studio/**` runtime)
- **Why unique**: Dense grid of question states (answered, flagged,
  visited, skipped) with keyboard nav that mirrors real exam UIs.
- **Shares**: motion tokens, focus-ring tokens, `COPY.terms.mock`.
- **Do not generalize**: The palette is the physical exam-day metaphor.

### Review Workspace (`src/components/mock-tests/studio/review/**`)
- **Why unique**: Side-by-side question / explanation / your-answer
  layout with Raman coaching threaded through.
- **Shares**: `SectionHeader`, `StatTile`, `TimelineItem`, `ErrorState`,
  `COPY.terms.review|performance|readiness`.
- **Do not generalize**: The review layout is a first-class product
  surface.

---

## Marketing / Public Home

### Home Hero + Journey Timeline (`src/components/home/hero.tsx`,
`src/components/home/journey-timeline.tsx`, `src/components/home/stats-strip.tsx`)
- **Why unique**: Marketing surfaces speak in oversized display
  typography and gradient chips. They intentionally break authenticated
  spacing to feel promotional.
- **Shares**: `font-heading`, `text-foreground`, `text-muted-foreground`,
  Tailwind `animate-fade-*` utilities.
- **Do not generalize**: `SectionHeader` and `TimelineItem` are tuned
  for authenticated density; forcing them here would break the hero
  scale.

---

## Knowledge Surfaces

### Knowledge Graph (`src/components/knowledge/**`,
`src/components/context-panel/**`)
- **Why unique**: Force-directed graph of concept nodes with hover
  neighborhoods and topic drill-down.
- **Shares**: motion tokens, `ThemedEmptyState kind="graph"`,
  `ThemedLoader kind="graph"`, color tokens for edges.
- **Do not generalize**: A generic list cannot express node adjacency
  or centrality.

### Mind Map Canvas (`src/components/reader/premium/**` / notes graph)
- **Why unique**: Free-form pan/zoom canvas with node-linking.
- **Shares**: motion tokens, focus-ring tokens.
- **Do not generalize**: Canvas interactions are outside the shared
  primitive contract.

---

## Adding a New Exception

1. The component **cannot** be built by composing shared primitives
   without losing a product-defining behaviour or data-density story.
2. It **still consumes** color tokens, motion tokens, typography, and
   `COPY.terms.*` — no hardcoded hex, no raw `duration-*`.
3. It has an accessibility story: focus order, labels on icon-only
   controls, keyboard support where interactive.
4. Add an entry here documenting **why unique**, **shares**, and **do
   not generalize** before merging.
