# Platform Polish Standards

The polish pass consolidates every surface behind a single set of shared
primitives. New features must reach for these before writing bespoke UI —
consistency is the product.

## Shared primitives

| Concern                       | Import                                                      |
| ----------------------------- | ----------------------------------------------------------- |
| Empty / loading / error       | `@/components/ui/state`                                     |
| Card / list / grid skeletons  | `@/components/ui/state`, `@/components/ui/skeletons/premium`|
| Motion tokens & variants      | `@/lib/motion`                                              |
| Mount / scroll reveal         | `@/components/ui/reveal` (`Reveal`)                         |
| Completion delight            | `@/components/ui/celebrate` (`CelebrationBurst`)            |
| Premium error surface         | `@/components/ui/premium-error` (`PremiumErrorCard`)        |
| Offline awareness             | `@/hooks/use-online-status`                                 |
| Animated KPI counters         | `@/components/ui/animated-counter`                          |
| Route scroll progress         | `@/components/ui/scroll-progress`                           |
| Section boundaries            | `@/components/ui/section-error-boundary`                    |

## Rules

1. **No spinners** on primary content surfaces — use `SkeletonCard`,
   `SkeletonList`, `SkeletonGrid`, or a domain skeleton from
   `components/ui/skeletons/`. Spinners are only acceptable inside
   button labels and inline actions.
2. **Every empty state** must render an icon, a title, a helpful
   description, and at least one CTA. `EmptyState` enforces this.
3. **Every error surface** must offer retry. Use `PremiumErrorCard` for
   route-level errors and `ErrorState` for inline ones. Never render
   raw error messages — pass them as `technical` for the disclosure.
4. **Every animation** must respect reduced motion. Use presets from
   `@/lib/motion` and `Reveal` — never hand-roll `initial` / `animate`
   without a `useReducedMotion()` guard.
5. **Buttons and tap targets** are at least `h-11 min-w-11` on mobile
   primary actions.
6. **Radius**: cards use `rounded-2xl`, chips / buttons use
   `rounded-full`, inputs use `rounded-xl`.
7. **Colors**: never hardcode Tailwind palette colors on rendered
   surfaces — use semantic tokens (`bg-card`, `text-muted-foreground`,
   `bg-brand`, `text-destructive`, …).
8. **Delight** (`CelebrationBurst`) is reserved for genuine milestones:
   streak extension, mock completion, mastery threshold crossed. Never
   for routine saves.

## Reduced-motion contract

Every animated primitive in the polish set collapses to a static render
when `prefers-reduced-motion: reduce` is set. New animations must
either use the shared presets or gate on `useReducedMotion()`.
