# Anusandhan Canvas — Visual Language RC1

The Home page is the visual DNA of Anusandhan. This folder is that DNA
turned into React primitives. Every authenticated page composes from here
and only from here for chrome (backgrounds, headings, buttons, surfaces,
chips, dividers, empty states).

## The four commandments

1. **Warm canvas, always.** Pages open on `bg-canvas-bg` via `<PageCanvas>`.
   Never `bg-background`, never `bg-card` on chrome.
2. **Whitespace before borders.** The default separator is space. Use
   `<Surface>` (borderless) for grouping. `<ActionCard>` is rare — reserve
   it for primary interactive surfaces. Never nest cards.
3. **One primary CTA per screen.** `<PrimaryButton>` appears once. Every
   other action is a `<GhostButton>` or a plain link.
4. **Four type levels only.** `<Display>` / `<Heading>` / `<Body>` /
   `<Caption>`. No ad-hoc `text-2xl font-bold` on page code.

## Canonical page shape

```tsx
<PageCanvas>
  <PageHero
    eyebrow="Today"
    title="Complete Thermodynamics — chapter 3"
    description="You're 22 minutes from today's goal."
    primary={<PrimaryButton to="/raman/tutor">Continue Learning</PrimaryButton>}
  />

  <Section eyebrow="Mission">…</Section>
  <Section eyebrow="Companion">…</Section>
</PageCanvas>
```

## What NOT to import on authenticated pages

- `@/components/ui/card` — use `<Surface>` or `<ActionCard>`.
- Hardcoded colors (`text-white`, `bg-black`, `#hex`) — use canvas tokens.
- New heading utilities — use `<Display>`/`<Heading>`.

## Tokens

Defined in `src/styles.css` under "Anusandhan Canvas". Semantic aliases:
`--color-canvas-bg`, `--color-canvas-bg-alt`, `--color-canvas-ink`,
`--color-canvas-ink-soft`, `--color-canvas-hairline`. Accents:
`--color-a-lime`, `--color-a-orange`, `--color-a-cyan`, `--color-a-blue`,
`--color-a-coral`, `--color-a-yellow`, `--color-a-emerald`,
`--color-a-indigo`, `--color-a-lavender`.

## Canonical primitives (RC4)

The design system is closed. New authenticated pages compose only from:

`PageCanvas` · `PageHero` · `Section` · `Surface` · `ActionCard` ·
`PrimaryButton` · `GhostButton` · `Chip` · `Eyebrow` · `SoftDivider` ·
`EmptyState` · `CanvasSkeleton` / `CanvasSkeletonList` / `CanvasSkeletonGrid` ·
`Display` · `Heading` · `Body` · `Caption`.

New primitives require explicit justification. Legacy imports below are
**deprecated** and will be removed once every route migrates:

- `@/components/ui/page-primitives` — `PageShell`, `PageHeader`, `Section`,
  `PrimaryAction*`, `SecondaryAction`, `Disclosure`, `ListRow`, `EmptyState`
- `@/components/app/ui` — every `App*` primitive
- `@/components/ui/card` for chrome — replace with `Surface` / `ActionCard`
- ad-hoc `text-2xl font-bold`, `font-heading`, `text-muted-foreground` on
  authenticated page bodies — replace with `Display` / `Heading` / `Body` /
  `Caption`

## Motion vocabulary

- Duration ≤ 250ms.
- Easing: `ease-out` for enter, `ease-in` for exit.
- Only three transforms: fade, soft scale (0.98 → 1), gentle slide (≤ 8px).
- No bounce, no spring overshoot.
- Every animation must respect `motion-reduce:animate-none` /
  `motion-reduce:transition-none`.

## Spacing rhythm

Only the 8-point ladder: `2 / 4 / 6 / 8 / 12` (Tailwind units → 8 / 16 / 24 /
32 / 48 px). No arbitrary values on page chrome.

## Loading & empty states

- Loading → `<CanvasSkeleton*>`. Never a page-body spinner.
- Empty → `<EmptyState>`. Warm, human, actionable. Never "No data available."

