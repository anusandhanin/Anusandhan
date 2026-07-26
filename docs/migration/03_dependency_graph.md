# 03 — Dependency Graph & Migration Order

This is the exact order in which objects must be created in the target project.
`04_schema_export.sql` is already written in this order; this document explains *why*, so
that a partial re-run can be reasoned about.

## Layer order (top → bottom = first → last)

```text
L0  Extensions            pgcrypto, uuid-ossp, vector, pg_net, pg_cron, pg_stat_statements
     │                    (vector/pg_net live in `public`; must exist before any table
     │                     using `vector` columns or any cron command)
     ▼
L1  Enums (11)            app_role, exam_status, question_type, ...
     │                    referenced by table column types → must precede tables
     ▼
L2  Sequences             role_audit_log_chain_seq_seq
     ▼
L3  Tables (162)          created WITHOUT foreign keys first (pg_dump style),
     │                    so table order is irrelevant at this stage
     ▼
L4  Functions (74)        SECURITY DEFINER helpers + trigger functions.
     │                    `public.has_role()` MUST exist before L7 policies and before
     │                    any storage policy that calls it.
     │                    Functions that query tables need L3 done first.
     ▼
L5  Constraints           PRIMARY KEY / UNIQUE / CHECK, then FOREIGN KEY (all tables exist)
     ▼
L6  Indexes (442)         incl. pgvector ivfflat/hnsw indexes (need `vector` from L0)
     ▼
L7  RLS enable + policies (284)   policies reference L4 functions and L5 columns
     ▼
L8  Triggers (83)         bind L4 functions to L3 tables
     ▼
L9  View                  learning_assets_unified (depends on its source tables)
     ▼
L10 Grants                anon / authenticated / service_role per table
     ▼
L11 Storage buckets       avatars, content-sources, tutor-uploads, database_export_25_07_26
     ▼
L12 Storage policies      on storage.objects (one calls public.has_role → needs L4)
     ▼
L13 Realtime publication  document_knowledge, pdf_documents
     ▼
L14 Auth users import     (auth.users) — MUST precede any data referencing user_id
     ▼
L15 Reference data seed   exams → exam_categories → exam_subjects → exam_chapters →
     │                    exam_topics, concepts → concept_edges, categories, badges,
     │                    achievements, quest_definitions, reward_catalog,
     │                    daily_challenges, referral_campaigns, admin_feature_flags,
     │                    notification_ingestion_sources, content_sources, pyq_papers →
     │                    pyq_questions
     ▼
L16 User data seed        profiles → user_roles → everything user-scoped
     ▼
L17 pg_cron jobs          re-pointed at the NEW project host + NEW anon key
     ▼
L18 App secrets/env       set in the new project before first request
```

## Hard ordering rules (violations cause failures)

1. `CREATE EXTENSION vector` before any table with a `vector(n)` column
   (`exam_embeddings.embedding`, `pyq_embeddings.embedding`).
2. All enums before tables — a missing type aborts the whole `CREATE TABLE`.
3. `public.has_role(uuid, app_role)` before every policy that calls it (~80 policies) and
   before the `Admins manage content-sources storage` storage policy.
4. `public.update_updated_at_column()` (and siblings) before their triggers.
5. Foreign keys after all tables — the graph has cycles at table level, so FK creation must
   be a separate pass.
6. `auth.users` rows before any `public.*` insert with a `user_id` FK to `auth.users`.
7. Grants after tables; without them PostgREST returns permission errors even with RLS
   policies present.
8. pg_cron jobs last — they immediately start firing HTTP calls at whatever URL they hold.

## Foreign-key clusters (seed order within L15/L16)

```text
auth.users
 ├─ profiles ─┬─ user_roles
 │            ├─ learner_stats, student_profile, user_exam_selection, user_exam_secondary
 │            ├─ ai_note_folders → ai_notes
 │            ├─ ai_flashcard_folders → ai_flashcard_decks → ai_flashcards → ai_flashcard_reviews
 │            ├─ ai_quiz_folders → ai_generated_quizzes → ai_quiz_attempts / ai_quiz_generations
 │            ├─ ai_tutor_sessions → ai_tutor_messages
 │            ├─ raman_conversations → raman_messages / raman_artifacts
 │            ├─ nova_sessions → nova_messages ; nova_goals ; nova_recommendations
 │            ├─ study_plans → study_plan_items
 │            ├─ pyq_practice_sessions → pyq_session_attempts
 │            ├─ learning_sessions → learning_events
 │            ├─ quest_attempts / quest_room_results
 │            ├─ referral_codes → referral_invites → referral_attributions → referral_rewards
 │            └─ user_kv_store, xp_events, user_xp, user_streaks, user_badges, user_achievements
exams
 ├─ exam_categories → exam_subjects → exam_chapters → exam_topics
 ├─ exam_intelligence, exam_cutoffs, exam_vacancies, exam_eligibility_rules
 ├─ exam_notifications, exam_roadmap_milestones, exam_knowledge_graph, exam_embeddings
 └─ concept_exam_weights ← concepts
concepts → concept_edges, concept_memory, document_concepts, user_concept_mastery
content_sources → content_documents → content_extracted_items → content_review_events
                → content_ingestion_jobs
pdf_documents → pdf_chunks, pdf_sections, pdf_reading_progress, pdf_selection_marks
pyq_papers → pyq_questions → pyq_embeddings / pyq_question_clusters / pyq_flags / pyq_bookmarks
pyq_clusters → pyq_question_clusters
mock_blueprints → mock_blueprint_versions
quizzes → questions → quiz_attempts
learning_objects → learning_edges ; learning_assets → learning_classifications
agent_jobs → agent_job_events
notification_ingestion_sources → notification_ingestion_runs
beta_invites → beta_invite_redemptions ; beta_experiments → beta_experiment_assignments
```

## Code-side dependency chain

```text
src/integrations/supabase/client.ts        (browser, publishable key)
src/integrations/supabase/client.server.ts (service role — server only)
src/integrations/supabase/auth-middleware.ts (requireSupabaseAuth)
        ▲
        │ imported by
78 × src/lib/**/*.functions.ts  ──►  routes (_authenticated/*) and components
src/routes/api/**               ──►  src/server/ai/*  ──►  external AI vendors
public.has_role()               ──►  admin routes + 80 RLS policies
pg_cron ──► pg_net ──► /api/public/hooks/*  ──► agent_jobs / content_ingestion_jobs tables
```

Breaking rule for the new project: `*.functions.ts` must stay in client-safe paths
(`src/lib/**`), and `client.server.ts` may only be imported *inside* a handler via
`await import(...)`. This is already the case in the current repo — preserve it.

## Circular / deferred references

- `profiles.id` ↔ several tables reference back to `profiles`; insert `profiles` first.
- `learning_objects` ↔ `learning_edges` (self-referential via source/target) — insert nodes
  before edges.
- `concepts` ↔ `concept_edges` — same pattern.
- `pyq_questions` ↔ `pyq_clusters` via the join table `pyq_question_clusters` — insert both
  parents first.
- `admin_invitations.invited_by` → `auth.users` (self-referencing admin chain) — import all
  auth users before admin tables.
