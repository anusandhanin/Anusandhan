# Canonical Syllabus Schema

`src/lib/schema/` defines the **single official data contract** for the Anusandhan
syllabus knowledge graph. Every AI agent — Raman Tutor, Knowledge Provider,
Mock Architect, Quiz Generator, Flashcards, Mind Maps, Notes Generator,
Revision Engine, Analytics, Daily Challenge, PYQ Intelligence, Recommendation
Engine — must consume this schema instead of redeclaring its own interfaces.

## Why this exists

Before this module every consumer defined its own `Topic` / `Chapter` /
`Subject` interfaces, which drifted out of sync with the Syllabus Builder
output. The canonical schema solves that with:

- One Zod schema (`syllabus-schema.ts`) mirroring the builder's output exactly.
- One set of types (`syllabus-types.ts`) inferred via `z.infer<>` — never
  manually duplicated.
- One set of pure structural helpers (`syllabus-utils.ts`) — no business logic.

## Files

| File | Purpose |
| --- | --- |
| `syllabus-schema.ts` | Zod schemas + `SYLLABUS_SCHEMA_VERSION` constant. |
| `syllabus-types.ts` | Types inferred from the Zod schema. |
| `syllabus-utils.ts` | Validation, traversal, stats, integrity, migrations. |

## Using the types

```ts
import type { SyllabusGraph, TopicNode, ChapterNode } from "@/lib/schema/syllabus-types";

function summarizeTopic(topic: TopicNode) { /* ... */ }
```

Never redeclare `Topic`, `Chapter`, `Subject`, or `SyllabusGraph` locally.
If a field is missing, add it to the canonical schema.

## Validating at boundaries

Validate every time raw data enters or leaves the system:

```
AI Output → validateSyllabus → Enrichment → Storage
Database Read → validateSyllabus → Knowledge Provider → Consumers
```

```ts
import { validateSyllabus, assertValidSyllabus, safeParseSyllabus }
  from "@/lib/schema/syllabus-utils";

const result = validateSyllabus(raw);           // z.SafeParseReturnType
const graph  = safeParseSyllabus(raw);          // SyllabusGraph | null
const strict = assertValidSyllabus(raw);        // throws on invalid
```

The schema is **permissive by design** — every object uses `.passthrough()`
and most fields are optional, so raw builder output validates as-is while
still being fully typed.

## Adding a new field

1. Add the field to the correct sub-schema in `syllabus-schema.ts` as
   **optional** (`z.string().optional()`, etc.).
2. Do not touch existing fields — additive only.
3. Types in `syllabus-types.ts` update automatically via `z.infer<>`.
4. If the addition is structurally significant, bump
   `SYLLABUS_SCHEMA_VERSION` and register a migration in
   `syllabus-utils.ts`.

## Schema versioning

`meta.schema_version` identifies the contract version. The current baseline
is `"2.0"`. Rules:

- Never remove a field. Only add optional ones.
- Increment `SYLLABUS_SCHEMA_VERSION` on every structural change.
- Register migrations in `MIGRATIONS` and expose them as `migrateV<N>ToV<N+1>`
  helpers. `migrateSyllabus(data, target)` is the entry point.

## Backward compatibility rules

- Public APIs of `syllabus-builder.functions.ts` never change signature.
- Consumers still receive the same shape they used before this schema landed.
- Every schema is `.passthrough()`, so unknown fields are preserved end-to-end.
- Validation failures **never** silently drop data — either the tree is
  accepted (`safeParse`) or an explicit error is thrown (`assertValidSyllabus`).

## Migration philosophy

- Migrations are pure functions `(data) => data`.
- They MUST be idempotent and MUST preserve unknown fields.
- A migration never removes data — at most it renames, defaults, or copies.
- After migration, re-validate with `assertValidSyllabus`.
