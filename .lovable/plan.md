## Phase 4 — Platform Cohesion & Premium UX Pass

Goal: make Anusandhan feel like one operating system. Instead of hand-editing 130+ routes, I'll land the polish in shared foundations (tokens + primitives) so the change propagates everywhere at once, then do targeted sweeps for the highest-traffic surfaces.

### Approach

Two lanes, in this order:

1. **Foundations lane** — one motion/spacing/typography vocabulary that everything already imports.
2. **Component lane** — upgrade the shared primitives (Card, Button, Skeleton, EmptyState, Tooltip, PageTransition) so every consumer inherits the polish.

No new features. No backend. No route or AI changes.

### 1. Motion system (`src/lib/motion/tokens.ts` + `presets.ts`)

One source of truth. Everything else imports from here.

```text
duration:  fast 120ms | base 200ms | slow 320ms | ambient 600ms
easing:    standard [0.4,0,0.2,1] | emphasized [0.2,0,0,1] | spring {stiff:260,damp:24}
lift:      y:-2, shadow:soft→elevated, 200ms standard
```

Presets: `fadeIn`, `fadeInUp`, `scaleIn`, `stagger(50ms)`, `pageEnter`, `cardHover`, `modalEnter`, `drawerEnter`, `dropdownEnter`, `tooltipEnter`. Existing `feature-board/animations/primitives` re-exports from this file so nothing breaks.

`useReducedMotion()` hook — every preset collapses to opacity-only when the user prefers reduced motion.

### 2. Spacing + typography tokens (`src/styles.css`)

Add semantic spacing scale in `@theme`:
```
--space-hero: 4rem   --space-section: 3rem   --space-card: 1.25rem
--space-stack: 1rem  --space-inline: 0.75rem --space-tight: 0.5rem
```

Typography utilities via `@utility`: `.type-display`, `.type-h1`, `.type-h2`, `.type-h3`, `.type-body`, `.type-caption`, `.type-mono-sm`. Each fixes size + line-height + tracking so heading hierarchy is uniform.

### 3. Shared primitive upgrades

- **`src/components/ui/card.tsx`** — one radius (`rounded-2xl`), one border (`border-border/60`), one shadow (`shadow-soft` → `shadow-elevated` on hover), consistent `hover:-translate-y-0.5 transition-all duration-200`. Add optional `interactive` prop.
- **`src/components/ui/button.tsx`** — normalize hover/pressed/focus-visible rings, add `loading` prop with animated dots, ensure disabled + success + danger variants share the same transition curve. Touch target ≥44px on primary sizes.
- **`src/components/ui/skeleton.tsx`** — replace basic pulse with shimmer; ship variants `SkeletonCard`, `SkeletonStat`, `SkeletonList`, `SkeletonChart`, `SkeletonHero`.
- **`src/components/ui/tooltip.tsx`** — enter/exit via motion presets, 150ms delay, arrow, keyboard focus support.
- **`src/components/ui/empty-state.tsx`** (new) — illustration slot + title + description + primary CTA. Ship 5 domain illustrations (notes, quizzes, mocks, flashcards, planner) as inline SVG.
- **`src/components/ui/animated-counter.tsx`** (new) — count-up hook + component honoring reduced motion.
- **`src/components/ui/page-transition.tsx`** (new) — wraps `<Outlet />` in `_authenticated/route.tsx` with a subtle fade+lift on route change.
- **`src/components/ui/scroll-progress.tsx`** (new) — thin top bar tied to window scroll; mounted in `AppShell`.

### 4. Icon normalization

Single `<Icon>` wrapper in `src/components/ui/icon.tsx` that enforces `strokeWidth={1.75}` and sizes `xs/sm/md/lg` (14/16/20/24). Doesn't rewrite call sites — new code adopts it; existing lucide usages continue to work, but I'll sweep the most visible surfaces (heroes, sidebars, dashboard cards).

### 5. Sound-design scaffolding (no audio yet)

`src/lib/sound/events.ts` — typed event registry (`study_completed`, `quiz_correct`, `mock_submitted`, `achievement_unlocked`, `planner_finished`) + `useSoundEvent()` hook that no-ops today, ready to swap in an audio engine later.

### 6. Targeted route sweeps

After the primitives land, I'll do a visual pass on the top-traffic surfaces to swap raw markup for the new primitives:

- Dashboard (`_authenticated/dashboard.tsx`) — empty states + skeletons + counters
- Notes / Flashcards / Quizzes / Mock Tests / Planner / Learning Hub — empty states + card polish
- Auth pages — page transition + focus rings

Everything else inherits automatically via Card/Button/Skeleton updates.

### 7. Verification

- Typecheck (`tsgo --noEmit`)
- Manual pass on `dashboard`, `notes`, `ask-raman`, `mind-maps`, `planner`, `admin` at 375/768/1440
- Reduced-motion check via emulated `prefers-reduced-motion`
- Keyboard tab-order spot check on dashboard + auth

### Out of scope (deliberately)

- Rewriting every route file (would balloon diff, high regression risk — inheritance via primitives covers 90%)
- New animations for their own sake
- Any backend / route / schema / AI change

### Technical notes

- Motion presets are plain objects consumed by framer-motion; no new dependency.
- All new tokens land in `src/styles.css` `@theme` so Tailwind utilities work everywhere.
- `EmptyState` illustrations are inline SVG (no asset pipeline changes, tree-shakeable).
- `PageTransition` uses `AnimatePresence mode="wait"` keyed on `location.pathname` — cheap, no layout thrash.

Ship this in one pass. Say the word and I'll execute end-to-end.
