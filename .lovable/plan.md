# PYQ Intelligence Engine

Stop citation rollout. Build a production-grade PYQ Intelligence layer that treats every past-year question as a first-class knowledge asset — ingested, structured, embedded, clustered, weighted, and exposed to Raman, Mock Tests, Quiz Studio, Revision, and Study Planner via a single retrieval API.

## Goals

1. Single source of truth for PYQs across exams, years, subjects, chapters, topics, concepts.
2. Reuse existing ingestion (`content_ingestion_jobs`, `content_documents`, `content_extracted_items`, `content-ocr.server.ts`), review workflow (`content_review_events`, `admin.content`, `admin.pipeline`), embeddings, and retrieval infra — no parallel pipelines.
3. Expose intelligence (frequency, trend, difficulty drift, concept weight, similarity, predicted importance) as reusable server functions consumed by 5 product surfaces.

## Architecture

```text
Uploads / URLs / OCR ──▶ content_ingestion_jobs ──▶ content_extracted_items
                                                        │
                                    (extractor: kind='pyq')
                                                        ▼
                                     pyq_questions  ◀── review workflow (existing)
                                          │
                              ┌───────────┼────────────┐
                              ▼           ▼            ▼
                        pyq_embeddings  pyq_clusters  pyq_concept_weights
                              │           │            │
                              └───────────┴────────────┘
                                          ▼
                            src/lib/pyq-intel.functions.ts  (retrieval API)
                                          ▼
        Raman · Mock Tests · Quiz Studio · Revision · Study Planner
```

## Slices

**S1 — Schema & ingestion binding (migration)**
- Add `pyq_embeddings(question_id, embedding vector(1536), model_version, updated_at)` with HNSW cosine index.
- Add `pyq_clusters(id, exam_id, subject_id, chapter_id, topic_id, centroid vector(1536), size, canonical_question_id, label)` + `pyq_question_clusters(question_id, cluster_id, similarity)`.
- Add `pyq_concept_weights(exam_id, concept_id, subject_id, chapter_id, topic_id, frequency, weighted_frequency, trend_slope, last_seen_year, difficulty_mean, predicted_importance, updated_at)`.
- Add `pyq_yearly_stats(exam_id, year, subject_id, chapter_id, topic_id, count, avg_difficulty, avg_marks)`.
- Extend `content_extracted_items.kind` to accept `'pyq'`; add promotion function `promote_extracted_pyq(item_id)` → inserts into `pyq_questions` with paper linkage.
- GRANTs + RLS: authenticated SELECT on weights/stats/clusters (read-only aggregates), service_role ALL; embeddings service_role only.

**S2 — Extraction & promotion**
- `src/lib/pyq-ingest.server.ts`: LLM extractor prompt producing structured pyq items (stem, options, answer, explanation, year, marks, subject/chapter/topic hints, difficulty).
- Wire into existing ingestion worker for documents flagged `source_type='pyq_paper'`.
- Admin promote UI: extend `admin.content.tsx` review row to "Promote to PYQ bank" → calls `promoteExtractedPyq` server fn.

**S3 — Embeddings & clustering job**
- `src/lib/pyq-embed.server.ts`: embed unembedded questions with `google/gemini-embedding-001` (dim 1536 via OpenAI variant if needed; align column dim to model). Batched, idempotent, resumable.
- Nightly `pg_cron` → `/api/public/hooks/pyq-reindex` (apikey-verified): (a) embed new, (b) recompute clusters per (exam, topic) via server-side k-nearest grouping, (c) refresh `pyq_yearly_stats` and `pyq_concept_weights` (frequency, exponential trend, difficulty mean, predicted_importance = weighted_freq * recency * (1 + trend_slope)).

**S4 — Retrieval API (`src/lib/pyq-intel.functions.ts`)**
Server functions, all `.middleware([requireSupabaseAuth])`:
- `findSimilarPyqs({ questionId | text, examId, limit })` — vector search.
- `topWeightedConcepts({ examId, subjectId?, limit })` — from `pyq_concept_weights`.
- `predictedHotTopics({ examId, horizonYears })` — trend + recency.
- `pyqFrequencyMatrix({ examId, groupBy: 'chapter'|'topic'|'concept' })` — for heatmaps.
- `pyqDrilldown({ examId, conceptId })` — yearly counts, difficulty drift, sample questions.
- `buildPyqBackedQuizSet({ examId, conceptIds, count, mode })` — weighted sampler.

**S5 — Raman integration**
- Priority scorer reads `pyq_concept_weights.predicted_importance` (not just user mistakes).
- New Raman card: "High-yield PYQ concepts this week" with drilldown.

**S6 — Mock Tests integration**
- Mock generator uses `buildPyqBackedQuizSet` with real-blueprint weights (per-exam yearly distribution from `pyq_yearly_stats`).
- Show "PYQ-weighted" badge and per-concept coverage summary.

**S7 — Quiz Studio integration**
- New tab "From PYQ Intelligence" → pick concepts (weighted list), difficulty, count → generates quiz using retrieved PYQs + LLM variants seeded by similar PYQs.

**S8 — Revision integration**
- Revision queue augmented by `topWeightedConcepts` × user mistake overlap.
- Cluster-based revision: one canonical question per cluster to avoid duplicate practice.

**S9 — Study Planner integration**
- Plan generator allocates time per concept proportional to `predicted_importance` × (1 − user_mastery).
- Weekly PYQ practice blocks auto-inserted, sourced via `buildPyqBackedQuizSet`.

**S10 — Admin intelligence dashboard**
- `admin.pyq-intel.tsx`: coverage per exam (questions embedded / clustered / weighted), top predicted concepts, cluster explorer, reindex trigger, job health.

## Technical notes

- Embedding model: `openai/text-embedding-3-small` (1536 dim, cost-efficient, HNSW-indexable directly).
- All server fns use `requireSupabaseAuth`; admin fns additionally check `has_role(uid,'admin')`.
- Cron endpoint uses `apikey` header pattern (anon key), not custom secret.
- No new tables in `auth`/`storage`; every new public table gets GRANT + RLS + `service_role ALL` in the same migration.
- Types regenerate after each migration; code slices land after their migration is approved.

## Delivery order

S1 → S2 → S3 → S4 (foundation) → S5–S9 in parallel (independent surfaces) → S10 (ops).

Reply **continue** to start with **Slice 1 (migration)**, or name a slice to jump to.
