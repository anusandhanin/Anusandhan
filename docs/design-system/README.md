# Design System — Shared Primitives

The V7/V8 primitives form the single vocabulary for every authenticated surface.

## Quick reference

| Primitive | Import | Purpose |
| --- | --- | --- |
| `SectionHeader` | `@/components/system` | Page/section title with eyebrow, subtitle, action, badge, contextChip, help. |
| `StatTile` | `@/components/system` | Big-number metric card with trend + icon + tone. |
| `TimelineItem` | `@/components/system` | One row of a dot-and-line timeline. |
| `ThemedEmptyState` | `@/components/system` | Standardized empty state, backed by `COPY.empty`. |
| `ThemedLoader` | `@/components/system` | Learning-themed loading silhouette (notebook / id-card / passport / graph / timeline / book-stack). |
| `UniversalContextBar` | `@/components/system` | Exam · Subject · Chapter · Concept · Stage · Session XP. |
| `ErrorState` | `@/components/system` | Every catch block's UI — offline / api / permission / ai / empty / expired / generic. |
| `MOTION`, `DURATION`, `EASE` | `@/lib/motion-tokens` | One motion vocabulary. |
| `useRestoreScroll(key)` | `@/hooks/use-restore-scroll` | Persist scroll for lists, workspaces, documents. |
| `COPY.terms` / `COPY.empty` / `COPY.labels` | `@/lib/microcopy` | Canonical strings. |

## Examples

### SectionHeader
```tsx
<SectionHeader
  eyebrow="Mock tests"
  title={COPY.terms.mock + " history"}
  subtitle="Every mock you've attempted this term"
  action={<Button size="sm">New mock</Button>}
  help="Mocks are graded and stamp your Academic Passport."
/>
```

### StatTile
```tsx
<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
  <StatTile label={COPY.terms.streak} value={12} unit="days" trend="up" delta="+3" tone="primary" icon={<Flame />} />
  <StatTile label={COPY.terms.xp}     value={"2,340"} trend="up" delta="+180" />
  <StatTile label="Accuracy"          value={"84%"}   trend="flat" hint="Last 7 mocks" />
  <StatTile label="Readiness"         value={"71%"}   trend="up"  tone="success" />
</div>
```

### TimelineItem
```tsx
<ol className="space-y-1">
  <TimelineItem tone="success" title="Completed Chapter 4"  timestamp="2h ago" description="Kinematics — 12 min" />
  <TimelineItem                title="Started Mock #12"     timestamp="Yesterday" />
  <TimelineItem tone="warning" title="Missed daily mission" timestamp="2 days ago" isLast />
</ol>
```

### ErrorState with automatic classification
```tsx
try {
  await work();
} catch (err) {
  return <ErrorState kind={classifyError(err)} onRetry={() => refetch()} />;
}
```

### Motion tokens
```tsx
import { MOTION } from "@/lib/motion-tokens";
<div className={cn("transition-colors", MOTION.base)}>…</div>
```

### Scroll restoration
```tsx
// Restore window scroll for a long document route
useRestoreScroll("read.$noteId");

// Restore an internal scroll container
const listRef = useRestoreScroll<HTMLDivElement>("notes.list");
return <div ref={listRef} className="overflow-y-auto h-full">…</div>;
```

## Extension rules

1. **Never fork a primitive.** If your use case needs a new visual state, add a
   prop (`tone`, `variant`, `compact`) — don't copy the component.
2. **Never hardcode concept names.** Use `COPY.terms.*`. Adding a new concept?
   Add it to `COPY.terms` first.
3. **Never spell durations by hand.** Use `MOTION.fast|base|slow|hero` or the
   `DURATION` / `EASE` constants.
4. **Icon-only buttons need `aria-label`.** Every `<Button size="icon">` must
   carry one; the primitives above already do this.
5. **Empty states get a preset.** If you need a new preset, add it to
   `COPY.empty` alongside `notes`, `flashcards`, `quizzes`, `mocks`,
   `achievements`, `revision`, `graph`, `generic`.

## Adoption tracking

See `docs/audit/RELEASE-1.0.md` for the current adoption counters and the
targets that gate the 1.0 release.
