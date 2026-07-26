# 05 — Seed Strategy

How to move data. **60 of 162 tables contain rows**; 102 are empty and need schema only.

## Classification

| Class | Meaning | Action |
|---|---|---|
| **A — Reference/config** | Product content, not user-owned | Copy verbatim, preserve IDs |
| **B — User data** | Rows keyed by `user_id` | Copy after auth users exist, preserve IDs |
| **C — Derived/telemetry** | Recomputable analytics, caches, embeddings | Optional; regenerate if cheap |
| **D — Empty** | 102 tables | Schema only |

## Tables with data (60)

| Table | Rows | Class | Notes |
|---|---|---|---|
| `user_kv_store` | 967 | B | workspace snapshots, UI prefs — copy verbatim |
| `study_plan_items` | 682 | B | needs `study_plans` first |
| `user_daily_ai_challenges` | 429 | B | |
| `concept_exam_weights` | 156 | A | needs `concepts` + `exams` |
| `learning_events` | 137 | C | telemetry; safe to drop, keeps streak history if kept |
| `ai_tutor_messages` | 135 | B | needs `ai_tutor_sessions` |
| `ai_quiz_attempts` | 57 | B | |
| `learning_sessions` | 54 | C | |
| `exams` | 52 | A | root of the exam tree |
| `concepts` | 52 | A | root of the knowledge graph |
| `concept_edges` | 46 | A | after `concepts` |
| `ai_notes` | 44 | B | after `ai_note_folders` |
| `daily_missions` | 42 | C | regenerated daily |
| `ai_flashcards` | 40 | B | after decks |
| `exam_chapters` | 37 | A | after `exam_subjects` |
| `ai_tutor_sessions` | 24 | B | |
| `nova_messages` | 22 | B | after `nova_sessions` |
| `content_sources` | 21 | A | pairs with the `content-sources` bucket |
| `pyq_questions` | 16 | A | after `pyq_papers` |
| `pdf_chunks` | 15 | A/C | re-derivable from the PDF if storage objects move |
| `quest_attempts` | 14 | B | |
| `ai_generated_quizzes` | 13 | B | |
| `ai_flashcard_reviews` | 11 | B | SM-2 scheduling state — **do not drop** |
| `badges` | 10 | A | |
| `achievements` | 9 | A | |
| `exam_subjects` | 8 | A | |
| `reward_catalog` | 8 | A | |
| `quest_definitions` | 8 | A | |
| `ai_quiz_generations` | 7 | C | |
| `quest_room_results` | 7 | B | |
| `admin_feature_flags` | 7 | A | **review values before copying** |
| `categories` | 7 | A | |
| `exam_categories` | 7 | A | |
| `learning_objects` | 7 | A | |
| `document_concepts` | 6 | A | |
| `student_ambassador_levels` | 6 | A | |
| `pyq_papers` | 4 | A | |
| `ai_flashcard_decks` | 4 | B | |
| `learning_edges` | 4 | A | after `learning_objects` |
| `pyq_practice_sessions` | 4 | B | |
| `user_roles` | 3 | B | **critical — admin access depends on it** |
| `raman_analytics_events` | 3 | C | |
| `notification_ingestion_sources` | 3 | A | |
| `profiles` | 2 | B | insert before all other user data |
| `raman_priority_scores` | 2 | C | |
| `user_exam_history` | 2 | B | |
| `user_exam_selection` | 2 | B | |
| `daily_challenges` | 2 | A | |
| `referral_codes` | 2 | B | preserve codes so existing links keep working |
| `learner_stats` | 2 | B | |
| `user_concept_mastery` | 2 | B | |
| `nova_sessions` | 2 | B | |
| `document_questions` | 1 | A | |
| `role_audit_log` | 1 | B | append-only chain; copy or start fresh |
| `pdf_reading_progress` | 1 | B | |
| `pdf_documents` | 1 | A | |
| `referral_campaigns` | 1 | A | |
| `pyq_bookmarks` | 1 | B | |
| `document_knowledge` | 1 | A | |
| `study_plans` | 1 | B | |

Total live rows ≈ **2,650** — small enough to move as SQL `INSERT`s or CSV in one pass.

## Empty tables (102) — schema only

All `admin_*` except `admin_feature_flags`, all `beta_*`, all `exam_*` intelligence tables
(`exam_intelligence`, `exam_cutoffs`, `exam_vacancies`, `exam_eligibility_rules`,
`exam_notifications`, `exam_embeddings`, `exam_knowledge_graph`, `exam_roadmap_milestones`,
`exam_architect_runs`, `exam_bookmarks`, `exam_topics`), `agent_jobs`, `agent_job_events`,
`worker_metrics`, `content_documents`, `content_extracted_items`, `content_ingestion_jobs`,
`content_review_events`, `mock_blueprints`, `mock_blueprint_versions`, `quizzes`,
`questions`, `quiz_attempts`, `mistakes`, `answer_confidence`, `flashcards`,
`smart_flashcard_reviews`, `study_notes`, `bookmarks`, `certificates`, `chapters`,
`subjects`, `communities`, `community_memberships`, `leaderboard_snapshots`,
`celebration_events`, `xp_events`, `user_xp`, `user_streaks`, `user_badges`,
`user_achievements`, `user_daily_challenges`, `recovery_tasks`, all remaining `pyq_*`,
`pdf_*` (sections, search_history, selection_marks), `reader_*`, `raman_*` (conversations,
messages, artifacts, user_memory, rate_buckets), `referral_*` (except codes/campaigns),
`notification_*` (runs, preferences), `learning_*` (assets, insights, classification*),
`concept_memory`, `ai_response_ratings`, `ai_note_folders`, `ai_quiz_folders`,
`ai_flashcard_folders`, `nova_goals`, `nova_recommendations`, `quest_*` (definitions kept),
`document_knowledge`-adjacent tables, `student_profile`, `user_exam_secondary`,
`user_kv_store`-adjacent none. See `02_database_inventory.md` for the authoritative
per-table row estimate.

## Recommended import order

1. **Auth users** (`auth.users` via Supabase user import / Admin API) — everything else
   depends on these UUIDs. Preserve the original `id` values.
2. **Reference (Class A)**: `categories`, `exams`, `exam_categories`, `exam_subjects`,
   `exam_chapters`, `concepts`, `concept_edges`, `concept_exam_weights`, `badges`,
   `achievements`, `quest_definitions`, `reward_catalog`, `daily_challenges`,
   `referral_campaigns`, `student_ambassador_levels`, `admin_feature_flags`,
   `notification_ingestion_sources`, `content_sources`, `pdf_documents`, `pdf_chunks`,
   `document_knowledge`, `document_concepts`, `document_questions`, `pyq_papers`,
   `pyq_questions`, `learning_objects`, `learning_edges`.
3. **Profiles & roles**: `profiles`, then `user_roles`.
4. **User data (Class B)**: `user_kv_store`, `learner_stats`, `user_exam_selection`,
   `user_exam_history`, `user_concept_mastery`, `study_plans` → `study_plan_items`,
   `ai_flashcard_decks` → `ai_flashcards` → `ai_flashcard_reviews`, `ai_notes`,
   `ai_generated_quizzes` → `ai_quiz_attempts` / `ai_quiz_generations`,
   `ai_tutor_sessions` → `ai_tutor_messages`, `nova_sessions` → `nova_messages`,
   `pyq_practice_sessions`, `pyq_bookmarks`, `pdf_reading_progress`, `quest_attempts`,
   `quest_room_results`, `user_daily_ai_challenges`, `referral_codes`, `role_audit_log`.
5. **Telemetry (Class C, optional)**: `learning_sessions` → `learning_events`,
   `daily_missions`, `raman_analytics_events`, `raman_priority_scores`.

## Mechanics

- Export with `pg_dump --data-only --column-inserts -t <table>` per table, or CSV +
  `\copy`. Column-inserts survive column-order drift.
- Run the whole data load inside one transaction with
  `SET session_replication_role = replica;` to defer FK/trigger side effects, then reset —
  this avoids trigger cascades (e.g. XP triggers firing on historical inserts).
- After load, bump sequences: only `role_audit_log_chain_seq_seq` needs
  `setval(..., max(chain_seq))`. All other PKs are UUIDs.
- Re-run `ANALYZE` after import.

## Do NOT copy

- `agent_jobs` / `content_ingestion_jobs` in-flight state (empty anyway) — would re-run work.
- `raman_rate_buckets` — rate-limit counters.
- Anything under `auth.*` other than users/identities.
- `admin_impersonation_sessions`, `admin_step_up_verifications`, `admin_known_devices`,
  `admin_session_revocations` — session artifacts; start clean.

## Verification after seeding

Row-count parity per table (`SELECT count(*)` on source vs target for the 60 tables),
then the functional checks in `11_verification_checklist.md`.
