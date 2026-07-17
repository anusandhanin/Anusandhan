# Anusandhan V4 — Learning Operating System

**Mission**: transform a collection of 115+ routes into one connected ecosystem where students discover capabilities by *intent*, not by URL.

## The five primary destinations

| # | Destination | Purpose | Owns features? |
|---|-------------|---------|----------------|
| 1 | `/` Home | Discovery — Continue, Mission, Revision Due, Weak Topics, Search | No |
| 2 | `/classroom` Classroom | All learning: Learn / Understand / Practice / Revise / Resources | Yes |
| 3 | `/exam-hub` Exam Hub | Overview / Syllabus / Current Affairs / PYQs / Mocks / Analytics / Resources | Yes |
| 4 | `/raman` Raman | Orchestration engine — one conversation, no navigation | Yes |
| 5 | `/profile` Profile | Progress, XP, Achievements, Community, Settings | Yes |

Community collapses **into** Profile. Quest becomes an ambient progress signal, not a page — the `/quest` observatory only *visualises* progress earned elsewhere. Admin stays entirely separate under `/admin/*`.

## Non-negotiables (Do Not Break)

Auth, RLS, existing schemas, existing APIs, feature flags, telemetry, AI providers, and every existing route must continue to resolve. Migration is by **redirect + merge**, never by delete.

## Delivery order

1. `01-capability-registry.md` — the single source of truth for every feature.
2. `02-navigation-audit.md` — every route classified (primary / secondary / contextual / admin / developer / orphaned).
3. `03-migration-plan.md` — how each existing route maps into the new architecture without losing functionality.

Only after these three documents are approved do we touch UI. The registry (`src/lib/learning-capabilities/`) already exists; V4 populates and enforces it.
