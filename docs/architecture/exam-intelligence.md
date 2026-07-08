# Exam Intelligence Architecture

Canonical reference for how Anusandhan reasons about exams. Every AI
capability — Raman, Planner, Mock Studio, Quiz Studio, Revision, Flashcards,
Mind Maps, Document Reader, Search, Analytics, Daily Challenge, and the
Recommendation Engine — reads from **one** source of truth.

```
                ┌───────────────────────────────┐
                │        Exam Architect         │  ← the ONLY writer
                │  (versioned pipeline, admin)  │
                └───────────────┬───────────────┘
                                │ writes
                                ▼
                ┌───────────────────────────────┐
                │   exam_intelligence (DB)      │
                │   exam_knowledge_graph        │
                └───────────────┬───────────────┘
                                │ reads
                                ▼
                ┌───────────────────────────────┐
                │   getExamContext() /          │  ← the ONLY reader
                │   loadExamContext()           │
                │  (request-scoped cache)       │
                └───────────────┬───────────────┘
                                │
        ┌───────────────────────┼───────────────────────┐
        ▼                       ▼                       ▼
    Raman *              Mock / Quiz Studio        Planner, Revision,
                                                    Flashcards, Mind Map,
                                                    Analytics, Doc Reader,
                                                    Daily Challenge, Search,
                                                    Recommendations
```

## Roles

| Layer | File | Role |
| --- | --- | --- |
| **Architect** | `src/lib/exam-architect.{functions,server}.ts` | Runs the versioned generation pipeline; produces immutable `exam_intelligence` rows and `exam_knowledge_graph` edges. Admin-only writes. |
| **Provider** | `src/lib/exam-context-provider.functions.ts` | Wraps the latest published version with request-scoped caching, normalized slices, and lazy loading. Only reader of `exam_intelligence`. |
| **Consumer Stubs** | `src/lib/ai-consumers.ts` | Typed integration points per AI capability. Consumers import from here. |

## Access Rules

**Allowed**

- Architect layer may write and read `exam_intelligence` / `exam_knowledge_graph`.
- Provider layer may read `exam_intelligence` / `exam_knowledge_graph`.
- Repository / admin / migration code may read `exams`, `exam_subjects`, `exam_chapters`, `exam_topics` for name lookups, counts, or search (never for AI reasoning).
- AI consumers import `loadExamContext` (or a stub from `ai-consumers.ts`).

**Forbidden**

- Any code outside the Architect and Provider calling `.from("exam_intelligence")`.
- Any AI consumer module calling `.from("exam_subjects" | "exam_chapters" | "exam_topics")` — that is duplicated business logic.
- Building study order, importance, weightage, or prerequisites manually.
- Bypassing the provider to reach the DB "for performance" — the provider already caches per-request.

Both rules are enforced by:

1. **ESLint** — `no-restricted-syntax` in `eslint.config.js` (globally forbids `exam_intelligence` reads, with an allow-list for Architect + Provider; extends to hierarchy tables for consumer modules).
2. **CI / pre-commit** — `scripts/check-exam-intelligence-access.sh` runs the same checks via ripgrep so violations fail the build even without ESLint.

Run the backup check locally:

```bash
bash scripts/check-exam-intelligence-access.sh
```

## Version Lifecycle

1. Admin calls `runExamArchitect({ examId, scope })`. Scopes: `full`, `pyq_refresh`, `books_refresh`, `notification_change`, `recommendations_only`.
2. The pipeline generates a new row with `version = max + 1`, `status = "draft"`.
3. On successful validation the run auto-promotes via `promote_exam_intelligence()` — the new row becomes `status = "published"`, `is_latest = true`; the previous latest is demoted to `archived`.
4. Consumers always see the current `is_latest` row. Older versions remain queryable through `getExamVersion` / `listExamVersions` / `compareExamVersions`.
5. `rollbackExamVersion({ examId, targetVersion })` re-promotes a prior version.

Immutability: once published, a version's payload is never mutated. Corrections ship as a new version.

## Caching & Lazy Loading

- **Request-scoped cache** — `loadExamContext(examId)` dedupes concurrent calls in the same Worker invocation. Multiple consumers in one request share one DB read.
- **Lazy sections** — `books`, `resources`, `current_affairs`, and `knowledge_graph` are only fetched when listed in `include`. Small consumers pay for small payloads.
- **Knowledge-graph filtering** — pass `relations` to fetch only the edge types you need (`PREREQUISITE`, `RELATED`, `COMMON_CONFUSION`, `BUILDS_ON`, `APPLICATION_OF`, `CURRENT_AFFAIRS`, `BOOK_REFERENCE`).

## Consumer Integration Example

```ts
// A new AI feature — say, a "focus session" generator.
import { loadExamContext, pickRoadmap } from "@/lib/exam-context-provider.functions";

export async function buildFocusSession(examId: string, minutes: number) {
  const ctx = await loadExamContext(examId, ["knowledge_graph"], ["PREREQUISITE"]);
  const roadmap = pickRoadmap(ctx, 30);
  // …compose prompt from ctx.analytics.mustDo + prerequisites + roadmap
}
```

Or use a ready-made stub:

```ts
import { RamanTutorContext } from "@/lib/ai-consumers";

const { mustDo, prerequisites, ctx } = await RamanTutorContext.load(examId);
```

## Adding a New AI Consumer

1. Add a stub to `src/lib/ai-consumers.ts` following the existing pattern — declare the exact slices (`include`) and relation types you need.
2. Use the stub in your feature module. Do not reintroduce direct DB reads.
3. Add prompt-specific logic behind the `TODO(prompt)` marker.
4. If your feature is a new file/directory that should be guarded, add its path to the AI-consumer override block in `eslint.config.js` **and** the `CONSUMER_GLOBS` array in `scripts/check-exam-intelligence-access.sh`.

## Never

- Never call `runExamArchitect` from a user-facing route.
- Never write to `exam_intelligence` from any consumer.
- Never reintroduce ad-hoc joins across exam hierarchy tables inside AI modules.
- Never fabricate exam metadata — if the intelligence layer lacks a field, extend the Architect pipeline, not the consumer.
