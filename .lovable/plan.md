
## Visual Language RC1 — Rollout Plan

The Home page (public `/` + authenticated home) already carries the warm
visual DNA: `--warm-bg`, `--warm-ink`, section accents `--a-*`, and the
`mk-*` utilities (`mk-container`, `mk-section`, `mk-headline`, `mk-h1/h2`,
`mk-btn-primary`, `mk-btn-ghost`, `mk-eyebrow`, `mk-lift`, `mk-press`,
`--marketing-radius`, `--mk-shadow-*`). Today only marketing pages use them.
The Dashboard and every authenticated surface use a separate cool token set
(`--background`, shadcn `card`, tight borders). That is the drift.

The fix is **not** more CSS on Dashboard. The fix is one shared canvas
language and a small set of primitives every page composes from.

### Phase 1 — Extract Home DNA into a shared canvas system

1. **Unify the two "Homes."** Diff public `/` (`src/routes/index.tsx` +
   `src/components/marketing/*`) against the authenticated home surface
   (`src/components/home/*`). Fold any drift into the marketing tokens —
   marketing is the source. No new tokens if `mk-*` / `--warm-*` /
   `--a-*` already cover it.

2. **Promote the tokens out of the "Marketing" bucket.** In
   `src/styles.css`, rename the "Marketing Redesign v2" section to
   "Anusandhan canvas — global visual language" and add semantic aliases
   so page code never types `mk-*`:

   ```css
   --canvas-bg: var(--warm-bg);
   --canvas-bg-alt: var(--warm-bg-2);
   --canvas-ink: var(--warm-ink);
   --canvas-radius: var(--marketing-radius);        /* 28px */
   --canvas-radius-lg: var(--marketing-radius-lg);  /* 36px */
   --canvas-shadow-soft: var(--mk-shadow-2);
   --canvas-shadow-lift: var(--mk-shadow-4);
   ```

   Add `@theme inline` entries so `bg-canvas-bg`, `text-canvas-ink`, etc.
   become real Tailwind utilities. Keep the old `mk-*` names as aliases —
   nothing in marketing breaks.

3. **Build one primitives folder: `src/components/canvas/`.** These are
   the *only* building blocks authenticated pages may use for chrome.

   ```text
   src/components/canvas/
     page.tsx           <PageCanvas>       warm bg + generous top spacing
     section.tsx        <Section>          8/16/24 rhythm, optional eyebrow + title
     hero.tsx           <PageHero>         eyebrow · display title · sub · one CTA
     surface.tsx        <Surface>          borderless "one canvas" wrapper (opt tint)
     card.tsx           <ActionCard>       the RARE bordered card (primary actions only)
     button.tsx         <PrimaryButton> <GhostButton>   wraps mk-btn-primary / mk-btn-ghost
     eyebrow.tsx        <Eyebrow>          uppercase caption chip
     chip.tsx           <Chip tone="lime|orange|cyan|blue|coral|yellow|emerald">
     divider.tsx        <SoftDivider>      hairline OR pure whitespace helper
     empty-state.tsx    <EmptyState>       warm, illustrated, encouraging copy
     type.tsx           <Display> <Heading> <Body> <Caption>   the ONLY four levels
     index.ts
   ```

   Every primitive uses the shared tokens — no hardcoded colors, no
   shadcn `Card`, no `border border-border/60` boxes.

4. **Document the four commandments** in
   `src/components/canvas/README.md`:
   - Warm canvas background, never `bg-background`/`bg-card` on chrome.
   - Whitespace before borders. Borders only inside `<ActionCard>`.
   - One primary CTA per screen (`<PrimaryButton>`).
   - Four type levels only. No new heading utilities in page code.

### Phase 2 — Dashboard as reference implementation

Rebuild `src/components/raman/dashboard/**` **using only canvas
primitives**. No structural changes — same sections, same data, same
reading order established in RC5. Only the chrome changes.

- `index.tsx` → wrap in `<PageCanvas>`, use `<Section eyebrow="…">` for
  Mission / Companion / Today / This week / Recent / Statistics. Delete
  the hand-rolled `Section` component and the `space-y-10` shell.
- `hero-card.tsx` → `<PageHero>` with mission line, progress, remaining
  time, single `<PrimaryButton>Continue</PrimaryButton>`. Drops
  `bg-card`, drops the border, sits directly on the warm canvas.
- `mission-checklist.tsx`, `companion-surface.tsx`,
  `recent-activity.tsx`, `weekly-momentum.tsx`, `stats-mini.tsx`,
  `daily-reflection.tsx` → replace `rounded-2xl border … bg-card`
  wrappers with `<Surface>` (borderless) or nothing at all; use
  `<Chip>` for streak/tag pills; typography via `<Heading>` /
  `<Body>` / `<Caption>` only.
- `src/routes/_authenticated/raman.tsx` → the workspace shell adopts the
  warm canvas background so Dashboard doesn't fight the AppShell. Tab
  bar restyled to sit on canvas (no card border).

### Phase 3 — Validate

- Screenshot `/` and `/raman` side by side via Playwright at 1280×1800;
  attach both PNGs and confirm shared rhythm (background, type scale,
  spacing, CTA style, no card-in-card).
- Grep the Dashboard tree for regressions: `border-border`, `bg-card`,
  `bg-background`, `rounded-2xl border`, `shadow-` on chrome elements,
  raw hex/`text-white`/`bg-black` — all must be zero inside
  `src/components/raman/dashboard/**`.
- `tsgo --noEmit` clean.
- Sanity: `mk-*` utilities still resolve (marketing pages unchanged).

### Phase 4 — Later, one page per turn

Once Dashboard is the proven reference, migrate in this order — each in
its own turn, each using **only** canvas primitives, no page-specific
chrome:

Classroom → Exam Hub → Raman (Tutor/Mentor/Insights sub-pages) →
Profile → Library → Notes → Flashcards → Mock Studio → Resources →
Analytics → Settings.

Not in scope for this turn. Do not touch those pages yet.

### Non-negotiables (encoded in the primitives, not in prose)

- No `src/components/ui/card` on authenticated chrome.
- No new `border … bg-card` wrappers outside `<ActionCard>`.
- No purple/indigo gradient dominance. Accents from `--a-*` only.
- No AI-marketing words ("Smart", "AI-Powered", "Recommended") in copy.
- Motion ≤ 250ms, via existing `motion-fx-*` / `mk-press` / `mk-lift`.

### Files this turn will touch

Add:
- `src/components/canvas/{page,section,hero,surface,card,button,eyebrow,chip,divider,empty-state,type,index}.tsx`
- `src/components/canvas/README.md`

Edit:
- `src/styles.css` — add canvas token aliases + `@theme inline` entries;
  section rename comment. No existing tokens changed.
- `src/components/raman/dashboard/index.tsx`
- `src/components/raman/dashboard/hero-card.tsx`
- `src/components/raman/dashboard/mission-checklist.tsx`
- `src/components/raman/dashboard/companion-surface.tsx`
- `src/components/raman/dashboard/recent-activity.tsx`
- `src/components/raman/dashboard/weekly-momentum.tsx`
- `src/components/raman/dashboard/stats-mini.tsx`
- `src/components/raman/dashboard/daily-reflection.tsx`
- `src/routes/_authenticated/raman.tsx` — warm canvas + tab bar restyle.

Verify: `tsgo --noEmit` + Playwright side-by-side screenshots of `/` and
`/raman`.
