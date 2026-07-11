# Anusandhan Design System

Post Phase 4/5 reference. Presentation-layer contract for every authenticated
workspace (Home, Classroom, Exam Hub, Raman, Profile).

Principle: **calm, premium, academic**. Optimize for long study sessions —
readability wins over visual novelty.

---

## 1. Design Tokens

All tokens are declared in `src/styles.css` via `@theme` / `@theme inline`
against shadcn semantic variables. Never hardcode colors, gradients, or
shadows in components.

### Color

| Token | Purpose |
| --- | --- |
| `bg-background` / `text-foreground` | Page canvas + primary text |
| `bg-card` / `text-card-foreground` | Panel / section / tile surface |
| `bg-muted` / `text-muted-foreground` | Secondary surfaces, meta text, skeletons |
| `bg-primary` / `text-primary-foreground` | Primary CTAs and active accents |
| `bg-foreground` / `text-background` | Inverted CTA / dark hero tile |
| `border-border`, `border-border/60` | Standard panel border |

### Semantic color (reserved — keep meaning)

| Token / class | Meaning |
| --- | --- |
| `text-emerald-600` / `bg-emerald-600` (or `/10`) | Success, mastered, hiring, positive delta |
| `text-amber-600` / `bg-amber-500/10` | Warning, streak, premium marker, achievement |
| `text-rose-600` | Error, overdue, focus-next, weakness |
| `text-orange-600` | Urgency, overdue-soon |
| `text-blue-600` / `text-sky-600` / `text-violet-600` | Category / type indicators (certificates, tags) |
| Badge tier ramps (bronze → platinum) | Achievement rank |

### Typography

- `font-heading` — display / hero titles.
- Default system stack for body via `font-body`.
- Tabular numbers: `tabular-nums` on all metrics, scores, XP.

### Spacing / layout

- Section rhythm: `space-y-4` inside a page, `space-y-6` between major sections.
- Standard panel padding: `p-5` (compact), `p-6 md:p-8` (hero).
- Reading width for prose: `max-w-2xl` – `max-w-3xl`.

### Radius

- `rounded-xl` — controls, chips, small tiles.
- `rounded-2xl` — cards, panels, empty states.
- `rounded-3xl` — hero sections, workspace shells.

### Elevation

- Default: **no shadow**. Depth via `border-border/60` on `bg-card`.
- Overlays only: `shadow-lg` (popovers, dropdowns), `shadow-2xl` (dialogs).
- Never use `shadow-md` / `shadow-brand` / hover-lift on content cards.

### Motion

- Transitions: `transition-colors` or `transition` (default). Duration ≤ 200ms.
- No `hover:-translate-*`, no `active:scale-*` on content cards.
- Respect `prefers-reduced-motion` — never animate on scroll by default.

### Borders

- Always `border-border` or `border-border/60`. No arbitrary color borders.

---

## 2. Shared Primitives — when to use

| Primitive | Use for |
| --- | --- |
| `AppCard` | Generic tile / panel wrapper. Default surface for content blocks. |
| `AppMetricCard` | Single KPI with value, label, optional delta. |
| `AppPageHeader` | Page title + optional description + action row. |
| `AppSection` | Titled content region inside a page. |
| `AppPanel` | Sidebar / side-drawer panels with header + body. |
| `AppToolbar` | Filter / action row above a list or table. |
| `AppEmptyState` | Zero-state with icon, headline, description, primary action. |
| `AppSkeleton` | Loading placeholders. Match final content shape. |
| `AppBadge` | Status / category chips. Use semantic tones only. |

Rule: never wrap an `App*` primitive just to add decorative styling. If the
primitive doesn't render correctly for a legitimate case, extend the primitive.

### Intentionally not consolidated

- **Student ID card** (`profile.tsx`): physical-ID artifact — kept its metallic
  OKLCH background, guilloché, NFC chip, holographic pip, QR.
- **Certificate document** (`certificates.tsx`): the certificate *is* the
  artifact; per-type gradients remain on the document template, not on chrome.
- **Badge tier ramps** (`badges.tsx`): bronze/silver/gold/platinum gradients
  encode achievement tier.
- **shadcn primitives** (`Dialog`, `Popover`, `DropdownMenu`, `Button`, etc.):
  Radix-backed, ARIA-correct; do not re-wrap.

---

## 3. Semantic Color Policy

| | Decorative (avoid) | Semantic (preserve) |
| --- | --- | --- |
| Intent | Aesthetic only | Encodes meaning |
| Examples removed | `bg-gradient-to-br from-blue-500 to-purple-600`, `from-amber-50 via-orange-50 to-rose-50`, `bg-clip-text` rainbow titles, backdrop-blur blobs | `bg-emerald-600` progress, `text-rose-600` overdue, amber streak icon, per-type certificate ramps |
| Rule | Replace with `bg-card` / `bg-foreground` / neutral tokens | Keep — removing it destroys information |

When in doubt: ask "does color communicate status here?"
Yes → keep. No → remove.

---

## 4. Card language

Every content surface in the authenticated app renders as:

```tsx
<div className="rounded-2xl border border-border/60 bg-card p-5">…</div>
```

- Hero variants: `rounded-3xl`, `p-6 md:p-8`.
- Inverted CTA hero tile: `bg-foreground text-background` (no gradient).
- Never combine `bg-card` with `shadow-md`; border alone provides separation.

---

## 5. Accessibility contract

- Icon-only `Button`s carry `aria-label`.
- Focus visible via `focus-visible:ring-2 focus-visible:ring-ring`.
- Contrast pairs: `foreground/background`, `primary/primary-foreground`,
  `foreground/background` for inverted tiles. No `text-white` on pale tints.
- One `<main>` per route (in the `_authenticated` layout).
- Motion respects `prefers-reduced-motion`; no auto-playing decorative loops.

---

## 6. Cross-workspace consistency (verified)

| Workspace | Card language | Notes |
| --- | --- | --- |
| Home | `bg-card border-border/60` | Migrated 4A |
| Classroom | Same | Migrated 4B |
| Study Hub | Same | Migrated 4B |
| Exam Hub | Same | Migrated 4C |
| Raman (Dashboard, Mentor, Tutor) | Same | Migrated 4D |
| Profile | Same (+ ID/Certificate artifacts) | Migrated 4E |
