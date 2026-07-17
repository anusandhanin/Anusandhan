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
