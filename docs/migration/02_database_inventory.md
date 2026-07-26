# 02 — Database Inventory

Source of truth: live Postgres catalog of the current Supabase project, read on 2026-07-26.
Everything below is generated from `pg_catalog` / `information_schema` — nothing is inferred.

## Totals

| Object | Count |
|---|---|
| Schemas documented | `public` (+ `storage`, `auth`, `cron`, `extensions`, `vault` managed by Supabase) |
| Tables (public) | 162 |
| Views (public) | 1 |
| Enums (public) | 11 |
| Functions (public, plpgsql/sql) | 74 |
| Triggers (public, non-internal) | 83 |
| RLS policies (public) | 284 |
| Indexes (public) | 442 |
| Sequences (public) | 1 (`role_audit_log_chain_seq_seq`) |
| Extensions | 8 |
| Storage buckets | 4 |
| Storage policies | 5 |
| Realtime tables | 2 |
| Scheduled (pg_cron) jobs | 6 |
| Supabase Edge Functions | 0 (all backend logic is TanStack server functions/routes) |

RLS is **ENABLED on all 162 public tables** (0 exceptions).

## Extensions

| Extension | Version | Schema | Needed for |
|---|---|---|---|
| plpgsql | 1.0 | pg_catalog | all trigger/DB functions |
| pgcrypto | 1.3 | extensions | `gen_random_uuid()`, hashing |
| uuid-ossp | 1.1 | extensions | legacy uuid generation |
| pg_stat_statements | 1.11 | extensions | slow-query diagnostics |
| vector (pgvector) | 0.8.0 | public | `exam_embeddings`, `pyq_embeddings`, retrieval |
| pg_net | 0.20.3 | public | cron → HTTP hook calls |
| pg_cron | 1.6.4 | pg_catalog | 6 scheduled jobs |
| supabase_vault | 0.3.1 | vault | Supabase-managed |

## Enums

- `app_role: 'admin', 'student', 'super_admin', 'moderator', 'editor', 'support'`
- `beta_experiment_status: 'draft', 'running', 'paused', 'completed'`
- `beta_invite_tier: 'early_access', 'premium', 'creator', 'institution', 'internal', 'qa', 'admin', 'public'`
- `beta_referral_status: 'pending', 'converted', 'rewarded', 'fraud'`
- `beta_waitlist_status: 'waiting', 'invited', 'joined', 'dropped'`
- `mock_blueprint_status: 'draft', 'validated', 'generated', 'archived'`
- `pyq_difficulty: 'easy', 'medium', 'hard'`
- `pyq_question_type: 'mcq_single', 'mcq_multi', 'numerical', 'descriptive', 'true_false', 'assertion_reason'`
- `pyq_session_mode: 'single', 'mini', 'practice', 'full', 'paper'`
- `pyq_session_source: 'official', 'ai', 'mixed'`
- `pyq_session_status: 'in_progress', 'submitted', 'abandoned'`

## Views

- `learning_assets_unified` — read model over learning assets. Depends on the tables it unions; create **after** all tables. Full definition in `04_schema_export.sql`.

## Sequences

- `role_audit_log_chain_seq_seq` — owned by `role_audit_log.chain_seq`.

## Functions (public)

Security-definer functions are load-bearing for RLS (notably `has_role`) — they must exist **before** policies are created.

- `admin_list_user_sessions (_user_id uuid) -> TABLE(id uuid, created_at timestamp with time zone, updated_at timestamp with time zone, refreshed_at timestamp with time zone, not_after timestamp with time zone, user_agent text, ip text, aal text) [SECURITY DEFINER, plpgsql]`
- `admin_overview_counts () -> jsonb [SECURITY DEFINER, plpgsql]`
- `admin_revoke_session (_session_id uuid) -> boolean [SECURITY DEFINER, plpgsql]`
- `agent_jobs_touch_updated_at () -> trigger [invoker, plpgsql]`
- `award_xp (_user_id uuid, _amount integer, _reason text, _metadata jsonb) -> void [SECURITY DEFINER, plpgsql]`
- `bootstrap_super_admin (_user_id uuid) -> jsonb [SECURITY DEFINER, plpgsql]`
- `bulk_promote_extracted_pyqs (_item_ids uuid[]) -> jsonb [SECURITY DEFINER, plpgsql]`
- `cancel_ingestion_job (_job_id uuid) -> boolean [SECURITY DEFINER, plpgsql]`
- `check_concept_prerequisites (_concept_slug text, _user_id uuid) -> TABLE(prereq_id uuid, prereq_slug text, prereq_title text, mastery numeric, status text) [invoker, sql]`
- `compute_raman_priority_scores (_user_id uuid) -> integer [invoker, plpgsql]`
- `count_super_admins () -> integer [SECURITY DEFINER, sql]`
- `derive_mastery_status (_mastery numeric, _attempts integer) -> text [invoker, sql]`
- `derive_mastery_status (_mastery numeric, _attempts integer, _recent_accuracy numeric, _days_since integer) -> text [invoker, sql]`
- `enqueue_ingestion_job (_document_id uuid, _stage text, _priority integer, _payload jsonb) -> uuid [SECURITY DEFINER, plpgsql]`
- `find_root_blockers (_user_id uuid, _limit integer) -> TABLE(concept_id uuid, slug text, title text, mastery numeric, blocks integer) [invoker, sql]`
- `generate_weekly_report (_user_id uuid) -> jsonb [invoker, plpgsql]`
- `get_community_stats (_slug text) -> TABLE(community_id uuid, kind text, name text, member_count integer, qualified_referrals bigint) [SECURITY DEFINER, sql]`
- `get_concept_explanation (_slug text, _user_id uuid) -> jsonb [invoker, plpgsql]`
- `get_inviter_public (_code text) -> TABLE(display_name text, avatar_url text, ambassador_level text, qualified_referrals integer, institution_name text) [SECURITY DEFINER, sql]`
- `get_learning_insights (_user_id uuid) -> jsonb [invoker, plpgsql]`
- `get_learning_timeline (_limit integer, _subject text, _user_id uuid) -> TABLE(at timestamp with time zone, kind text, title text, detail text, subject text) [invoker, sql]`
- `get_performance_snapshot (_user_id uuid) -> jsonb [invoker, plpgsql]`
- `get_quiz_questions (_quiz_id uuid) -> TABLE(id uuid, quiz_id uuid, question text, options jsonb, explanation text, sort_order integer) [SECURITY DEFINER, sql]`
- `get_raman_next_best_action (_user_id uuid) -> jsonb [invoker, plpgsql]`
- `get_strong_topics (_user_id uuid, _limit integer) -> TABLE(concept_id uuid, slug text, title text, subject text, chapter text, mastery numeric, status text, attempts integer) [invoker, sql]`
- `get_weak_topics (_user_id uuid, _limit integer) -> TABLE(concept_id uuid, slug text, title text, subject text, chapter text, mastery numeric, status text, attempts integer, last_practiced_at timestamp with time zone) [invoker, sql]`
- `handle_new_user () -> trigger [SECURITY DEFINER, plpgsql]`
- `has_fresh_step_up (_user_id uuid, _max_age_seconds integer) -> boolean [SECURITY DEFINER, sql]`
- `has_role (_user_id uuid, _role app_role) -> boolean [SECURITY DEFINER, sql]`
- `heartbeat_ingestion_job (_job_id uuid, _lease_token uuid, _percentage integer, _stage_label text, _estimated_remaining_secs integer) -> boolean [SECURITY DEFINER, plpgsql]`
- `highest_role (_user_id uuid) -> app_role [SECURITY DEFINER, sql]`
- `ingest_pyq_session_mastery (_session_id uuid) -> integer [SECURITY DEFINER, plpgsql]`
- `is_admin_or_higher (_user_id uuid) -> boolean [SECURITY DEFINER, sql]`
- `lease_agent_jobs (_owner text, _limit integer, _lease_seconds integer) -> SETOF agent_jobs [SECURITY DEFINER, plpgsql]`
- `lease_ingestion_jobs (_limit integer, _lease_seconds integer) -> SETOF content_ingestion_jobs [SECURITY DEFINER, plpgsql]`
- `level_for_xp (_xp integer) -> integer [invoker, sql]`
- `match_content_items (query_embedding vector, match_count integer, filter_exam text, filter_subject text, filter_kinds text[]) -> TABLE(id uuid, document_id uuid, kind text, title text, body text, data jsonb, page_start integer, page_end integer, language text, similarity double precision, document_title text, document_exam text, document_subject text, document_chapter text) [SECURITY DEFINER, sql]`
- `match_pdf_chunks (_query_embedding vector, _document_id uuid, _user_id uuid, _match_count integer, _kinds text[], _min_page integer, _max_page integer) -> TABLE(id uuid, chunk_index integer, page integer, page_end integer, chapter_title text, heading text, kind text, text text, similarity double precision) [SECURITY DEFINER, sql]`
- `on_learning_event () -> trigger [SECURITY DEFINER, plpgsql]`
- `on_quiz_attempt_capture_mistakes () -> trigger [SECURITY DEFINER, plpgsql]`
- `on_quiz_attempt_gamify () -> trigger [SECURITY DEFINER, plpgsql]`
- `prevent_last_super_admin_removal () -> trigger [SECURITY DEFINER, plpgsql]`
- `promote_exam_intelligence (_intelligence_id uuid) -> uuid [SECURITY DEFINER, plpgsql]`
- `promote_extracted_pyq (_item_id uuid, _exam_id_override uuid, _paper_id_override uuid) -> uuid [SECURITY DEFINER, plpgsql]`
- `pyq_search_similar (_query_embedding vector, _exam_id uuid, _limit integer) -> TABLE(question_id uuid, similarity double precision) [SECURITY DEFINER, sql]`
- `pyq_unembedded_batch (_limit integer) -> TABLE(id uuid, stem text, options jsonb) [SECURITY DEFINER, sql]`
- `quest_touch_updated_at () -> trigger [invoker, plpgsql]`
- `raman_touch_conversation () -> trigger [SECURITY DEFINER, plpgsql]`
- `recompute_user_mastery (_user_id uuid) -> integer [invoker, plpgsql]`
- `record_step_up (_method text) -> TABLE(id uuid, expires_at timestamp with time zone) [SECURITY DEFINER, plpgsql]`
- `referrals_touch_updated_at () -> trigger [invoker, plpgsql]`
- `refresh_pyq_concept_weights (_exam_id uuid) -> integer [SECURITY DEFINER, plpgsql]`
- `refresh_pyq_yearly_stats (_exam_id uuid) -> integer [SECURITY DEFINER, plpgsql]`
- `role_audit_compute_hash (_prev text, _ts timestamp with time zone, _actor uuid, _target uuid, _action text, _role text, _prev_role text, _reason text) -> text [invoker, sql]`
- `role_audit_log_readonly () -> trigger [invoker, plpgsql]`
- `role_audit_log_seal () -> trigger [SECURITY DEFINER, plpgsql]`
- `role_audit_verify_chain (_limit integer) -> TABLE(id uuid, ok boolean, expected text, actual text, chain_seq bigint) [SECURITY DEFINER, plpgsql]`
- `role_rank (_role app_role) -> integer [invoker, sql]`
- `rollback_exam_intelligence (_exam_id uuid, _target_version integer) -> uuid [SECURITY DEFINER, plpgsql]`
- `set_updated_at () -> trigger [invoker, plpgsql]`
- `slugify (input text) -> text [invoker, sql]`
- `snapshot_mock_blueprint_version () -> trigger [invoker, plpgsql]`
- `submit_quiz_attempt (_quiz_id uuid, _answers jsonb, _duration_seconds integer) -> jsonb [SECURITY DEFINER, plpgsql]`
- `sync_profile_communities () -> trigger [SECURITY DEFINER, plpgsql]`
- `tg_ai_notes_touch () -> trigger [invoker, plpgsql]`
- `tg_extracted_pyq_default_status () -> trigger [invoker, plpgsql]`
- `tg_learning_assets_touch () -> trigger [invoker, plpgsql]`
- `tg_pyq_session_intelligence () -> trigger [SECURITY DEFINER, plpgsql]`
- `touch_updated_at () -> trigger [invoker, plpgsql]`
- `update_streak (_user_id uuid) -> void [SECURITY DEFINER, plpgsql]`
- `update_updated_at_column () -> trigger [invoker, plpgsql]`
- `upsert_community (_kind text, _name text, _country text) -> uuid [SECURITY DEFINER, plpgsql]`
- `user_kv_store_touch () -> trigger [invoker, plpgsql]`
- `weekly_leaderboard () -> TABLE(user_id uuid, full_name text, avatar_url text, weekly_xp integer, events integer) [SECURITY DEFINER, sql]`

## Triggers (public)

- `agent_jobs_touch on agent_jobs`
- `ai_note_folders_touch on ai_note_folders`
- `ai_notes_touch on ai_notes`
- `architect_runs_touch on exam_architect_runs`
- `beta_feedback_touch on beta_feedback`
- `beta_waitlist_updated_at on beta_waitlist`
- `concept_memory_set_updated_at on concept_memory`
- `concepts_touch on concepts`
- `content_documents_touch on content_documents`
- `content_extracted_touch on content_extracted_items`
- `content_jobs_touch on content_ingestion_jobs`
- `content_sources_touch on content_sources`
- `exam_intelligence_touch on exam_intelligence`
- `exam_notifications_updated_at on exam_notifications`
- `exams_touch_updated_at on exams`
- `learning_assets_touch on learning_assets`
- `learning_objects_set_updated_at on learning_objects`
- `mistakes_touch on mistakes`
- `notification_ingestion_sources_updated_at on notification_ingestion_sources`
- `notification_preferences_touch on notification_preferences`
- `nova_goals_touch on nova_goals`
- `nova_recs_touch on nova_recommendations`
- `nova_sessions_touch on nova_sessions`
- `pdf_documents_touch on pdf_documents`
- `pdf_reading_progress_touch on pdf_reading_progress`
- `pyq_session_intelligence_trg on pyq_practice_sessions`
- `quest_attempts_touch on quest_attempts`
- `quest_definitions_touch on quest_definitions`
- `quiz_attempts_capture_mistakes on quiz_attempts`
- `raman_messages_touch on raman_messages`
- `raman_user_memory_set_updated_at on raman_user_memory`
- `reader_annotations_updated_at on reader_annotations`
- `reader_bookmarks_updated_at on reader_bookmarks`
- `reader_highlights_updated_at on reader_highlights`
- `recovery_tasks_touch on recovery_tasks`
- `role_audit_log_no_update on role_audit_log`
- `role_audit_log_seal_trg on role_audit_log`
- `trg_ai_generated_quizzes_touch on ai_generated_quizzes`
- `trg_ai_quiz_attempts_touch on ai_quiz_attempts`
- `trg_ai_quiz_folders_touch on ai_quiz_folders`
- `trg_aifc_touch on ai_flashcards`
- `trg_aifcd_touch on ai_flashcard_decks`
- `trg_aifcf_touch on ai_flashcard_folders`
- `trg_aifcr_touch on ai_flashcard_reviews`
- `trg_daily_missions_updated_at on daily_missions`
- `trg_document_knowledge_updated on document_knowledge`
- `trg_exam_bookmarks_updated on exam_bookmarks`
- `trg_exam_cutoffs_updated on exam_cutoffs`
- `trg_exam_eligibility_updated on exam_eligibility_rules`
- `trg_exam_roadmap_updated on exam_roadmap_milestones`
- `trg_exam_vacancies_updated on exam_vacancies`
- `trg_extracted_pyq_status on content_extracted_items`
- `trg_learner_stats_updated_at on learner_stats`
- `trg_learning_sessions_updated_at on learning_sessions`
- `trg_levels_touch on student_ambassador_levels`
- `trg_mock_blueprints_snapshot on mock_blueprints`
- `trg_mock_blueprints_updated_at on mock_blueprints`
- `trg_notes_updated on study_notes`
- `trg_on_learning_event on learning_events`
- `trg_pyq_clusters_updated on pyq_clusters`
- `trg_pyq_cw_updated on pyq_concept_weights`
- `trg_pyq_embeddings_updated on pyq_embeddings`
- `trg_pyq_papers_touch on pyq_papers`
- `trg_pyq_questions_touch on pyq_questions`
- `trg_pyq_sessions_touch on pyq_practice_sessions`
- `trg_pyq_ys_updated on pyq_yearly_stats`
- `trg_quiz_attempt_gamify on quiz_attempts`
- `trg_referral_campaigns_touch on referral_campaigns`
- `trg_referral_codes_touch on referral_codes`
- `trg_referral_invites_touch on referral_invites`
- `trg_referral_progress_touch on referral_progress`
- `trg_reward_catalog_touch on reward_catalog`
- `trg_sfr_updated on smart_flashcard_reviews`
- `trg_study_plans_updated on study_plans`
- `trg_sync_profile_communities on profiles`
- `trg_tutor_sessions_updated on ai_tutor_sessions`
- `trg_udc_updated on user_daily_challenges`
- `trg_user_achievements_updated on user_achievements`
- `trg_user_daily_ai_challenges_updated_at on user_daily_ai_challenges`
- `trg_user_xp_updated on user_xp`
- `user_exam_selection_touch_updated_at on user_exam_selection`
- `user_kv_store_touch on user_kv_store`
- `user_roles_super_admin_floor on user_roles`

## Storage

| Bucket | Public | Size limit | MIME allowlist |
|---|---|---|---|
| avatars | no | none | none |
| content-sources | no | none | none |
| tutor-uploads | no | none | none |
| database_export_25_07_26 | no | none | none |

Storage policies (on `storage.objects`) — see `08_storage_inventory.md`.
Note: `Admins manage content-sources storage` depends on `public.has_role()`, so the public
schema must be created before storage policies.

## Realtime

`supabase_realtime` publication includes: `document_knowledge`, `pdf_documents`.

## Edge functions depending on tables

None. There are **zero Supabase Edge Functions** (`supabase/functions/` is empty). All
database access happens through TanStack `createServerFn` handlers (78 files) and 16 HTTP
route handlers — see `09_api_inventory.md`.

---

# Per-table detail

Each entry lists columns/types/defaults/nullability, constraints (PK/FK/UNIQUE/CHECK),
indexes, triggers, RLS policies, grants, and inbound foreign-key references.

Output format is unaligned.
## achievements

- RLS: ENABLED | Rows (live est.): 9

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| slug | text | NOT NULL | — |
| name | text | NOT NULL | — |
| description | text | NULL | — |
| icon | text | NULL | — |
| target_value | integer | NOT NULL | 1 |
| xp_reward | integer | NOT NULL | 0 |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `achievements_pkey`: PRIMARY KEY (id)
- `achievements_slug_key`: UNIQUE (slug)

### Indexes

- CREATE UNIQUE INDEX achievements_pkey ON public.achievements USING btree (id)
- CREATE UNIQUE INDEX achievements_slug_key ON public.achievements USING btree (slug)

### Triggers

- none

### Policies

- `Admins manage achievements` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `Anyone authed reads achievements` (SELECT, roles={authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- user_achievements.achievement_id → achievements
## admin_feature_flags

- RLS: ENABLED | Rows (live est.): 7

### Columns

| column | type | nullable | default |
|---|---|---|---|
| key | text | NOT NULL | — |
| enabled | boolean | NOT NULL | false |
| description | text | NULL | — |
| updated_by | uuid | NULL | — |
| updated_at | timestamp with time zone | NOT NULL | now() |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `admin_feature_flags_updated_by_fkey`: FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL
- `admin_feature_flags_pkey`: PRIMARY KEY (key)

### Indexes

- CREATE UNIQUE INDEX admin_feature_flags_pkey ON public.admin_feature_flags USING btree (key)

### Triggers

- none

### Policies

- `feature_flags_read_auth` (SELECT, roles={authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## admin_impersonation_sessions

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| actor_id | uuid | NOT NULL | — |
| target_id | uuid | NOT NULL | — |
| reason | text | NULL | — |
| ip | text | NULL | — |
| user_agent | text | NULL | — |
| started_at | timestamp with time zone | NOT NULL | now() |
| ended_at | timestamp with time zone | NULL | — |

### Constraints

- `admin_impersonation_sessions_actor_id_fkey`: FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `admin_impersonation_sessions_target_id_fkey`: FOREIGN KEY (target_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `admin_impersonation_sessions_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX admin_impersonation_actor_idx ON public.admin_impersonation_sessions USING btree (actor_id, started_at DESC)
- CREATE UNIQUE INDEX admin_impersonation_sessions_pkey ON public.admin_impersonation_sessions USING btree (id)

### Triggers

- none

### Policies

- `impersonation_read_admin` (SELECT, roles={authenticated}) USING ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role)))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## admin_invitations

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| email | text | NOT NULL | — |
| role | app_role | NOT NULL | — |
| invited_by | uuid | NULL | — |
| token | text | NOT NULL | — |
| status | text | NOT NULL | 'pending'::text |
| expires_at | timestamp with time zone | NOT NULL | (now() + '14 days'::interval) |
| created_at | timestamp with time zone | NOT NULL | now() |
| accepted_at | timestamp with time zone | NULL | — |
| accepted_by | uuid | NULL | — |

### Constraints

- `admin_invitations_status_check`: CHECK ((status = ANY (ARRAY['pending'::text, 'accepted'::text, 'revoked'::text, 'expired'::text])))
- `admin_invitations_accepted_by_fkey`: FOREIGN KEY (accepted_by) REFERENCES auth.users(id) ON DELETE SET NULL
- `admin_invitations_invited_by_fkey`: FOREIGN KEY (invited_by) REFERENCES auth.users(id) ON DELETE SET NULL
- `admin_invitations_pkey`: PRIMARY KEY (id)
- `admin_invitations_token_key`: UNIQUE (token)

### Indexes

- CREATE INDEX admin_invitations_email_idx ON public.admin_invitations USING btree (lower(email))
- CREATE UNIQUE INDEX admin_invitations_pkey ON public.admin_invitations USING btree (id)
- CREATE INDEX admin_invitations_status_idx ON public.admin_invitations USING btree (status)
- CREATE UNIQUE INDEX admin_invitations_token_key ON public.admin_invitations USING btree (token)

### Triggers

- none

### Policies

- `admin_invitations_read_admin` (SELECT, roles={authenticated}) USING ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role)))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## admin_known_devices

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| fingerprint_hash | text | NOT NULL | — |
| user_agent_summary | text | NULL | — |
| ip_hint | text | NULL | — |
| first_seen_at | timestamp with time zone | NOT NULL | now() |
| last_seen_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `admin_known_devices_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `admin_known_devices_pkey`: PRIMARY KEY (id)
- `admin_known_devices_user_id_fingerprint_hash_key`: UNIQUE (user_id, fingerprint_hash)

### Indexes

- CREATE UNIQUE INDEX admin_known_devices_pkey ON public.admin_known_devices USING btree (id)
- CREATE UNIQUE INDEX admin_known_devices_user_id_fingerprint_hash_key ON public.admin_known_devices USING btree (user_id, fingerprint_hash)

### Triggers

- none

### Policies

- `own devices` (SELECT, roles={authenticated}) USING ((user_id = auth.uid()))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## admin_mfa_status

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| user_id | uuid | NOT NULL | — |
| enrolled | boolean | NOT NULL | false |
| factor_count | integer | NOT NULL | 0 |
| first_enrolled_at | timestamp with time zone | NULL | — |
| last_verified_at | timestamp with time zone | NULL | — |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `admin_mfa_status_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `admin_mfa_status_pkey`: PRIMARY KEY (user_id)

### Indexes

- CREATE UNIQUE INDEX admin_mfa_status_pkey ON public.admin_mfa_status USING btree (user_id)

### Triggers

- none

### Policies

- `admin can read all mfa status` (SELECT, roles={authenticated}) USING ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role)))
- `own mfa status` (SELECT, roles={authenticated}) USING ((user_id = auth.uid()))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## admin_notifications

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| channel | text | NOT NULL | 'both'::text |
| category | text | NOT NULL | — |
| subject | text | NOT NULL | — |
| body | text | NOT NULL | — |
| metadata | jsonb | NOT NULL | '{}'::jsonb |
| read_at | timestamp with time zone | NULL | — |
| email_status | text | NULL | 'pending'::text |
| email_dispatched_at | timestamp with time zone | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `admin_notifications_category_check`: CHECK ((category = ANY (ARRAY['role_change'::text, 'super_admin_promoted'::text, 'new_login'::text, 'new_device'::text, 'session_revoked'::text, 'password_reset_forced'::text, 'mfa_enrolled'::text, 'mfa_removed'::text])))
- `admin_notifications_channel_check`: CHECK ((channel = ANY (ARRAY['in_app'::text, 'email'::text, 'both'::text])))
- `admin_notifications_email_status_check`: CHECK ((email_status = ANY (ARRAY['pending'::text, 'sent'::text, 'skipped'::text, 'failed'::text])))
- `admin_notifications_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `admin_notifications_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX admin_notifications_pkey ON public.admin_notifications USING btree (id)
- CREATE INDEX idx_admin_notif_email_pending ON public.admin_notifications USING btree (email_status, created_at) WHERE (email_status = 'pending'::text)
- CREATE INDEX idx_admin_notif_user_unread ON public.admin_notifications USING btree (user_id, created_at DESC) WHERE (read_at IS NULL)

### Triggers

- none

### Policies

- `own notifications mark read` (UPDATE, roles={authenticated}) USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()))
- `own notifications read` (SELECT, roles={authenticated}) USING ((user_id = auth.uid()))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## admin_security_events

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| actor_id | uuid | NULL | — |
| actor_email | text | NULL | — |
| event_type | text | NOT NULL | — |
| capability | text | NULL | — |
| ip | text | NULL | — |
| user_agent | text | NULL | — |
| detail | jsonb | NOT NULL | '{}'::jsonb |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `admin_security_events_event_type_check`: CHECK ((event_type = ANY (ARRAY['auth_failed'::text, 'forbidden'::text, 'invitation_abuse'::text, 'invitation_expired'::text, 'suspicious_ip'::text, 'role_escalation_attempt'::text, 'permission_denied'::text, 'impersonation_start'::text, 'impersonation_end'::text])))
- `admin_security_events_actor_id_fkey`: FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE SET NULL
- `admin_security_events_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX admin_security_events_created_idx ON public.admin_security_events USING btree (created_at DESC)
- CREATE UNIQUE INDEX admin_security_events_pkey ON public.admin_security_events USING btree (id)
- CREATE INDEX admin_security_events_type_idx ON public.admin_security_events USING btree (event_type, created_at DESC)

### Triggers

- none

### Policies

- `security_events_read_admin` (SELECT, roles={authenticated}) USING ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role)))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## admin_session_revocations

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| actor_id | uuid | NOT NULL | — |
| target_id | uuid | NOT NULL | — |
| scope | text | NOT NULL | — |
| session_id | uuid | NULL | — |
| reason | text | NULL | — |
| ip | text | NULL | — |
| user_agent | text | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `admin_session_revocations_scope_check`: CHECK ((scope = ANY (ARRAY['single'::text, 'others'::text, 'global'::text, 'password_reset'::text])))
- `admin_session_revocations_actor_id_fkey`: FOREIGN KEY (actor_id) REFERENCES auth.users(id)
- `admin_session_revocations_target_id_fkey`: FOREIGN KEY (target_id) REFERENCES auth.users(id)
- `admin_session_revocations_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX admin_session_revocations_pkey ON public.admin_session_revocations USING btree (id)

### Triggers

- none

### Policies

- `admin can read revocations` (SELECT, roles={authenticated}) USING ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role)))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## admin_step_up_verifications

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| method | text | NOT NULL | — |
| verified_at | timestamp with time zone | NOT NULL | now() |
| expires_at | timestamp with time zone | NOT NULL | (now() + '00:05:00'::interval) |
| consumed_at | timestamp with time zone | NULL | — |
| ip | text | NULL | — |
| user_agent | text | NULL | — |

### Constraints

- `admin_step_up_verifications_method_check`: CHECK ((method = ANY (ARRAY['password'::text, 'totp'::text, 'mfa'::text])))
- `admin_step_up_verifications_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `admin_step_up_verifications_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX admin_step_up_verifications_pkey ON public.admin_step_up_verifications USING btree (id)
- CREATE INDEX idx_step_up_user_active ON public.admin_step_up_verifications USING btree (user_id, expires_at DESC) WHERE (consumed_at IS NULL)

### Triggers

- none

### Policies

- `own step-up rows` (SELECT, roles={authenticated}) USING ((user_id = auth.uid()))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## agent_job_events

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| job_id | uuid | NOT NULL | — |
| user_id | uuid | NOT NULL | — |
| kind | text | NOT NULL | — |
| step | text | NULL | — |
| message | text | NULL | — |
| payload | jsonb | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `agent_job_events_job_id_fkey`: FOREIGN KEY (job_id) REFERENCES agent_jobs(id) ON DELETE CASCADE
- `agent_job_events_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `agent_job_events_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX agent_job_events_job_idx ON public.agent_job_events USING btree (job_id, created_at DESC)
- CREATE UNIQUE INDEX agent_job_events_pkey ON public.agent_job_events USING btree (id)

### Triggers

- none

### Policies

- `Users can view their own agent job events` (SELECT, roles={authenticated}) USING ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## agent_jobs

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| workflow | text | NOT NULL | — |
| title | text | NOT NULL | — |
| status | text | NOT NULL | 'queued'::text |
| current_step | text | NULL | — |
| current_step_index | integer | NOT NULL | 0 |
| total_steps | integer | NOT NULL | 1 |
| progress | numeric | NOT NULL | 0 |
| input | jsonb | NOT NULL | '{}'::jsonb |
| state | jsonb | NOT NULL | '{}'::jsonb |
| output | jsonb | NULL | — |
| output_link | text | NULL | — |
| error | jsonb | NULL | — |
| retry_count | integer | NOT NULL | 0 |
| max_retries | integer | NOT NULL | 3 |
| priority | integer | NOT NULL | 0 |
| lease_owner | text | NULL | — |
| lease_expires_at | timestamp with time zone | NULL | — |
| scheduled_for | timestamp with time zone | NOT NULL | now() |
| started_at | timestamp with time zone | NULL | — |
| completed_at | timestamp with time zone | NULL | — |
| eta | timestamp with time zone | NULL | — |
| duration_ms | integer | NULL | — |
| tokens_used | integer | NOT NULL | 0 |
| metrics | jsonb | NOT NULL | '{}'::jsonb |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `agent_jobs_status_check`: CHECK ((status = ANY (ARRAY['queued'::text, 'running'::text, 'paused'::text, 'completed'::text, 'failed'::text, 'cancelled'::text, 'awaiting_user'::text])))
- `agent_jobs_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `agent_jobs_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX agent_jobs_lease_idx ON public.agent_jobs USING btree (status, scheduled_for) WHERE (status = ANY (ARRAY['queued'::text, 'running'::text]))
- CREATE UNIQUE INDEX agent_jobs_pkey ON public.agent_jobs USING btree (id)
- CREATE INDEX agent_jobs_user_status_idx ON public.agent_jobs USING btree (user_id, status, created_at DESC)

### Triggers

- `agent_jobs_touch`: CREATE TRIGGER agent_jobs_touch BEFORE UPDATE ON public.agent_jobs FOR EACH ROW EXECUTE FUNCTION agent_jobs_touch_updated_at()

### Policies

- `Users can create their own agent jobs` (INSERT, roles={authenticated}) WITH CHECK ((auth.uid() = user_id))
- `Users can delete their own agent jobs` (DELETE, roles={authenticated}) USING ((auth.uid() = user_id))
- `Users can update their own agent jobs` (UPDATE, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))
- `Users can view their own agent jobs` (SELECT, roles={authenticated}) USING ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- agent_job_events.job_id → agent_jobs
## ai_flashcard_decks

- RLS: ENABLED | Rows (live est.): 4

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| folder_id | uuid | NULL | — |
| title | text | NOT NULL | — |
| description | text | NULL | — |
| source_type | text | NOT NULL | 'topic'::text |
| source_meta | jsonb | NOT NULL | '{}'::jsonb |
| subject | text | NULL | — |
| pinned | boolean | NOT NULL | false |
| favorite | boolean | NOT NULL | false |
| settings | jsonb | NOT NULL | '{}'::jsonb |
| review_count | integer | NOT NULL | 0 |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `ai_flashcard_decks_folder_id_fkey`: FOREIGN KEY (folder_id) REFERENCES ai_flashcard_folders(id) ON DELETE SET NULL
- `ai_flashcard_decks_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `ai_flashcard_decks_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX ai_flashcard_decks_pkey ON public.ai_flashcard_decks USING btree (id)
- CREATE INDEX idx_aifcd_user ON public.ai_flashcard_decks USING btree (user_id)

### Triggers

- `trg_aifcd_touch`: CREATE TRIGGER trg_aifcd_touch BEFORE UPDATE ON public.ai_flashcard_decks FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `own decks` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- ai_flashcards.deck_id → ai_flashcard_decks
- ai_flashcard_reviews.deck_id → ai_flashcard_decks
## ai_flashcard_folders

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| name | text | NOT NULL | — |
| color | text | NULL | — |
| icon | text | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `ai_flashcard_folders_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `ai_flashcard_folders_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX ai_flashcard_folders_pkey ON public.ai_flashcard_folders USING btree (id)

### Triggers

- `trg_aifcf_touch`: CREATE TRIGGER trg_aifcf_touch BEFORE UPDATE ON public.ai_flashcard_folders FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `own folders` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- ai_flashcard_decks.folder_id → ai_flashcard_folders
## ai_flashcard_reviews

- RLS: ENABLED | Rows (live est.): 11

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| card_id | uuid | NOT NULL | — |
| deck_id | uuid | NOT NULL | — |
| status | text | NOT NULL | 'new'::text |
| level | text | NOT NULL | 'new'::text |
| ease | numeric | NOT NULL | 2.5 |
| interval_days | integer | NOT NULL | 0 |
| repetitions | integer | NOT NULL | 0 |
| correct_count | integer | NOT NULL | 0 |
| incorrect_count | integer | NOT NULL | 0 |
| time_spent_seconds | integer | NOT NULL | 0 |
| last_rating | text | NULL | — |
| next_review_at | timestamp with time zone | NULL | — |
| last_reviewed_at | timestamp with time zone | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |
| stability | numeric | NOT NULL | 1 |
| difficulty | numeric | NOT NULL | 5 |
| retention | numeric | NOT NULL | 1 |

### Constraints

- `ai_flashcard_reviews_card_id_fkey`: FOREIGN KEY (card_id) REFERENCES ai_flashcards(id) ON DELETE CASCADE
- `ai_flashcard_reviews_deck_id_fkey`: FOREIGN KEY (deck_id) REFERENCES ai_flashcard_decks(id) ON DELETE CASCADE
- `ai_flashcard_reviews_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `ai_flashcard_reviews_pkey`: PRIMARY KEY (id)
- `ai_flashcard_reviews_user_id_card_id_key`: UNIQUE (user_id, card_id)

### Indexes

- CREATE INDEX ai_flashcard_reviews_next_review_idx ON public.ai_flashcard_reviews USING btree (user_id, next_review_at)
- CREATE UNIQUE INDEX ai_flashcard_reviews_pkey ON public.ai_flashcard_reviews USING btree (id)
- CREATE UNIQUE INDEX ai_flashcard_reviews_user_id_card_id_key ON public.ai_flashcard_reviews USING btree (user_id, card_id)
- CREATE INDEX idx_aifcr_deck ON public.ai_flashcard_reviews USING btree (deck_id)
- CREATE INDEX idx_aifcr_user ON public.ai_flashcard_reviews USING btree (user_id)

### Triggers

- `trg_aifcr_touch`: CREATE TRIGGER trg_aifcr_touch BEFORE UPDATE ON public.ai_flashcard_reviews FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `own reviews` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## ai_flashcards

- RLS: ENABLED | Rows (live est.): 40

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| deck_id | uuid | NOT NULL | — |
| card_type | text | NOT NULL | 'qa'::text |
| front | text | NOT NULL | — |
| back | text | NOT NULL | — |
| hint | text | NULL | — |
| image_url | text | NULL | — |
| formula | text | NULL | — |
| difficulty | text | NOT NULL | 'medium'::text |
| sort_order | integer | NOT NULL | 0 |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |
| source_type | text | NOT NULL | 'manual'::text |
| source_id | text | NULL | — |
| source_ref | jsonb | NOT NULL | '{}'::jsonb |

### Constraints

- `ai_flashcards_deck_id_fkey`: FOREIGN KEY (deck_id) REFERENCES ai_flashcard_decks(id) ON DELETE CASCADE
- `ai_flashcards_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `ai_flashcards_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX ai_flashcards_pkey ON public.ai_flashcards USING btree (id)
- CREATE INDEX ai_flashcards_source_idx ON public.ai_flashcards USING btree (user_id, source_type, source_id)
- CREATE INDEX idx_aifc_deck ON public.ai_flashcards USING btree (deck_id)

### Triggers

- `trg_aifc_touch`: CREATE TRIGGER trg_aifc_touch BEFORE UPDATE ON public.ai_flashcards FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `own cards` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- ai_flashcard_reviews.card_id → ai_flashcards
## ai_generated_quizzes

- RLS: ENABLED | Rows (live est.): 13

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| folder_id | uuid | NULL | — |
| title | text | NOT NULL | — |
| source_type | text | NOT NULL | 'topic'::text |
| source_content | text | NULL | — |
| attachments | jsonb | NOT NULL | '[]'::jsonb |
| settings | jsonb | NOT NULL | '{}'::jsonb |
| questions | jsonb | NOT NULL | '[]'::jsonb |
| pinned | boolean | NOT NULL | false |
| status | text | NOT NULL | 'ready'::text |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `ai_generated_quizzes_folder_id_fkey`: FOREIGN KEY (folder_id) REFERENCES ai_quiz_folders(id) ON DELETE SET NULL
- `ai_generated_quizzes_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `ai_generated_quizzes_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX ai_generated_quizzes_pkey ON public.ai_generated_quizzes USING btree (id)

### Triggers

- `trg_ai_generated_quizzes_touch`: CREATE TRIGGER trg_ai_generated_quizzes_touch BEFORE UPDATE ON public.ai_generated_quizzes FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `own generated quizzes` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- ai_quiz_attempts.quiz_id → ai_generated_quizzes
## ai_note_folders

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| name | text | NOT NULL | — |
| color | text | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `ai_note_folders_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `ai_note_folders_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX ai_note_folders_pkey ON public.ai_note_folders USING btree (id)

### Triggers

- `ai_note_folders_touch`: CREATE TRIGGER ai_note_folders_touch BEFORE UPDATE ON public.ai_note_folders FOR EACH ROW EXECUTE FUNCTION tg_ai_notes_touch()

### Policies

- `own folders` (ALL, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- ai_notes.folder_id → ai_note_folders
## ai_notes

- RLS: ENABLED | Rows (live est.): 44

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| folder_id | uuid | NULL | — |
| title | text | NOT NULL | 'Untitled Notes'::text |
| topic | text | NULL | — |
| format | text | NOT NULL | 'short'::text |
| content | text | NOT NULL | ''::text |
| source_files | jsonb | NOT NULL | '[]'::jsonb |
| metadata | jsonb | NOT NULL | '{}'::jsonb |
| pinned | boolean | NOT NULL | false |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |
| favorited | boolean | NOT NULL | false |
| tags | text[] | NOT NULL | '{}'::text[] |
| subject | text | NULL | — |
| reading_time_minutes | integer | NULL | — |
| ai_model | text | NULL | — |
| last_opened_at | timestamp with time zone | NULL | — |

### Constraints

- `ai_notes_folder_id_fkey`: FOREIGN KEY (folder_id) REFERENCES ai_note_folders(id) ON DELETE SET NULL
- `ai_notes_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `ai_notes_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX ai_notes_folder_idx ON public.ai_notes USING btree (folder_id)
- CREATE UNIQUE INDEX ai_notes_pkey ON public.ai_notes USING btree (id)
- CREATE INDEX ai_notes_tags_gin_idx ON public.ai_notes USING gin (tags)
- CREATE INDEX ai_notes_user_favorited_idx ON public.ai_notes USING btree (user_id, favorited)
- CREATE INDEX ai_notes_user_last_opened_idx ON public.ai_notes USING btree (user_id, last_opened_at DESC NULLS LAST)
- CREATE INDEX ai_notes_user_updated_idx ON public.ai_notes USING btree (user_id, updated_at DESC)

### Triggers

- `ai_notes_touch`: CREATE TRIGGER ai_notes_touch BEFORE UPDATE ON public.ai_notes FOR EACH ROW EXECUTE FUNCTION tg_ai_notes_touch()

### Policies

- `own notes` (ALL, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- reader_highlights.note_id → ai_notes
- reader_bookmarks.note_id → ai_notes
- reader_annotations.note_id → ai_notes
- reader_events.note_id → ai_notes
## ai_quiz_attempts

- RLS: ENABLED | Rows (live est.): 57

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| quiz_id | uuid | NOT NULL | — |
| answers | jsonb | NOT NULL | '{}'::jsonb |
| flagged | jsonb | NOT NULL | '[]'::jsonb |
| current_index | integer | NOT NULL | 0 |
| time_taken_seconds | integer | NOT NULL | 0 |
| score | numeric | NULL | — |
| accuracy | numeric | NULL | — |
| correct_count | integer | NULL | — |
| total_count | integer | NULL | — |
| status | text | NOT NULL | 'in_progress'::text |
| completed_at | timestamp with time zone | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `ai_quiz_attempts_quiz_id_fkey`: FOREIGN KEY (quiz_id) REFERENCES ai_generated_quizzes(id) ON DELETE CASCADE
- `ai_quiz_attempts_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `ai_quiz_attempts_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX ai_quiz_attempts_pkey ON public.ai_quiz_attempts USING btree (id)

### Triggers

- `trg_ai_quiz_attempts_touch`: CREATE TRIGGER trg_ai_quiz_attempts_touch BEFORE UPDATE ON public.ai_quiz_attempts FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `own ai quiz attempts` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## ai_quiz_folders

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| name | text | NOT NULL | — |
| color | text | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `ai_quiz_folders_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `ai_quiz_folders_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX ai_quiz_folders_pkey ON public.ai_quiz_folders USING btree (id)

### Triggers

- `trg_ai_quiz_folders_touch`: CREATE TRIGGER trg_ai_quiz_folders_touch BEFORE UPDATE ON public.ai_quiz_folders FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `own quiz folders` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- ai_generated_quizzes.folder_id → ai_quiz_folders
## ai_quiz_generations

- RLS: ENABLED | Rows (live est.): 7

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| topic | text | NOT NULL | — |
| difficulty | text | NOT NULL | 'medium'::text |
| question_count | integer | NOT NULL | 10 |
| status | text | NOT NULL | 'pending'::text |
| generated_quiz_id | uuid | NULL | — |
| payload | jsonb | NULL | '{}'::jsonb |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `ai_quiz_generations_generated_quiz_id_fkey`: FOREIGN KEY (generated_quiz_id) REFERENCES quizzes(id) ON DELETE SET NULL
- `ai_quiz_generations_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `ai_quiz_generations_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX ai_quiz_generations_pkey ON public.ai_quiz_generations USING btree (id)
- CREATE INDEX idx_ai_quiz_gen_quiz ON public.ai_quiz_generations USING btree (generated_quiz_id)
- CREATE INDEX idx_ai_quiz_gen_user ON public.ai_quiz_generations USING btree (user_id, created_at DESC)

### Triggers

- none

### Policies

- `Users manage own quiz gens` (ALL, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## ai_response_ratings

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| surface | text | NOT NULL | — |
| ref_id | uuid | NULL | — |
| rating | integer | NOT NULL | — |
| reason | text | NULL | — |
| metadata | jsonb | NOT NULL | '{}'::jsonb |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `ai_response_ratings_rating_check`: CHECK ((rating = ANY (ARRAY['-1'::integer, 1])))
- `ai_response_ratings_surface_check`: CHECK ((surface = ANY (ARRAY['raman'::text, 'quiz'::text, 'pdf'::text, 'notes'::text, 'flashcards'::text, 'planner'::text, 'other'::text])))
- `ai_response_ratings_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `ai_response_ratings_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX ai_response_ratings_pkey ON public.ai_response_ratings USING btree (id)
- CREATE INDEX ai_response_ratings_surface_ref_idx ON public.ai_response_ratings USING btree (surface, ref_id)
- CREATE INDEX ai_response_ratings_user_idx ON public.ai_response_ratings USING btree (user_id, created_at DESC)

### Triggers

- none

### Policies

- `Admins can view all ratings` (SELECT, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role))
- `Users can manage their own ratings` (ALL, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## ai_tutor_messages

- RLS: ENABLED | Rows (live est.): 135

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| session_id | uuid | NOT NULL | — |
| user_id | uuid | NOT NULL | — |
| role | text | NOT NULL | — |
| content | text | NOT NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |
| attachments | jsonb | NOT NULL | '[]'::jsonb |
| metadata | jsonb | NOT NULL | '{}'::jsonb |

### Constraints

- `ai_tutor_messages_role_check`: CHECK ((role = ANY (ARRAY['user'::text, 'assistant'::text, 'system'::text])))
- `ai_tutor_messages_session_id_fkey`: FOREIGN KEY (session_id) REFERENCES ai_tutor_sessions(id) ON DELETE CASCADE
- `ai_tutor_messages_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `ai_tutor_messages_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX ai_tutor_messages_pkey ON public.ai_tutor_messages USING btree (id)
- CREATE INDEX idx_ai_tutor_messages_session ON public.ai_tutor_messages USING btree (session_id, created_at)
- CREATE INDEX idx_ai_tutor_messages_user ON public.ai_tutor_messages USING btree (user_id, created_at DESC)

### Triggers

- none

### Policies

- `Users manage own tutor messages` (ALL, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## ai_tutor_sessions

- RLS: ENABLED | Rows (live est.): 24

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| title | text | NOT NULL | 'New chat'::text |
| subject_id | uuid | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `ai_tutor_sessions_subject_id_fkey`: FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL
- `ai_tutor_sessions_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `ai_tutor_sessions_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX ai_tutor_sessions_pkey ON public.ai_tutor_sessions USING btree (id)
- CREATE INDEX idx_ai_tutor_sessions_subject ON public.ai_tutor_sessions USING btree (subject_id)
- CREATE INDEX idx_ai_tutor_sessions_user ON public.ai_tutor_sessions USING btree (user_id, created_at DESC)

### Triggers

- `trg_tutor_sessions_updated`: CREATE TRIGGER trg_tutor_sessions_updated BEFORE UPDATE ON public.ai_tutor_sessions FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `Users manage own tutor sessions` (ALL, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- ai_tutor_messages.session_id → ai_tutor_sessions
## answer_confidence

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| attempt_id | uuid | NULL | — |
| question_id | uuid | NULL | — |
| confidence | text | NOT NULL | — |
| was_correct | boolean | NOT NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `answer_confidence_confidence_check`: CHECK ((confidence = ANY (ARRAY['very_confident'::text, 'confident'::text, 'unsure'::text, 'guessing'::text])))
- `answer_confidence_attempt_id_fkey`: FOREIGN KEY (attempt_id) REFERENCES quiz_attempts(id) ON DELETE CASCADE
- `answer_confidence_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `answer_confidence_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX answer_confidence_pkey ON public.answer_confidence USING btree (id)
- CREATE INDEX answer_confidence_user_idx ON public.answer_confidence USING btree (user_id, created_at DESC)

### Triggers

- none

### Policies

- `own confidence` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## badges

- RLS: ENABLED | Rows (live est.): 10

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| slug | text | NOT NULL | — |
| name | text | NOT NULL | — |
| description | text | NULL | — |
| icon | text | NULL | — |
| tier | text | NOT NULL | 'bronze'::text |
| xp_reward | integer | NOT NULL | 0 |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `badges_pkey`: PRIMARY KEY (id)
- `badges_slug_key`: UNIQUE (slug)

### Indexes

- CREATE UNIQUE INDEX badges_pkey ON public.badges USING btree (id)
- CREATE UNIQUE INDEX badges_slug_key ON public.badges USING btree (slug)

### Triggers

- none

### Policies

- `Admins manage badges` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `Anyone authed reads badges` (SELECT, roles={authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- user_badges.badge_id → badges
## beta_experiment_assignments

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| experiment_id | uuid | NOT NULL | — |
| user_id | uuid | NOT NULL | — |
| variant | text | NOT NULL | — |
| assigned_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `beta_experiment_assignments_experiment_id_fkey`: FOREIGN KEY (experiment_id) REFERENCES beta_experiments(id) ON DELETE CASCADE
- `beta_experiment_assignments_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `beta_experiment_assignments_pkey`: PRIMARY KEY (id)
- `beta_experiment_assignments_experiment_id_user_id_key`: UNIQUE (experiment_id, user_id)

### Indexes

- CREATE UNIQUE INDEX beta_experiment_assignments_experiment_id_user_id_key ON public.beta_experiment_assignments USING btree (experiment_id, user_id)
- CREATE UNIQUE INDEX beta_experiment_assignments_pkey ON public.beta_experiment_assignments USING btree (id)

### Triggers

- none

### Policies

- `Admins manage assignments` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `Users insert own assignment` (INSERT, roles={authenticated}) WITH CHECK ((user_id = auth.uid()))
- `Users see own assignment` (SELECT, roles={authenticated}) USING ((user_id = auth.uid()))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## beta_experiments

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| key | text | NOT NULL | — |
| name | text | NOT NULL | — |
| hypothesis | text | NULL | — |
| status | beta_experiment_status | NOT NULL | 'draft'::beta_experiment_status |
| variants | jsonb | NOT NULL | '[]'::jsonb |
| allocation | jsonb | NOT NULL | '{}'::jsonb |
| guardrails | jsonb | NOT NULL | '[]'::jsonb |
| primary_metric | text | NULL | — |
| started_at | timestamp with time zone | NULL | — |
| ended_at | timestamp with time zone | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `beta_experiments_pkey`: PRIMARY KEY (id)
- `beta_experiments_key_key`: UNIQUE (key)

### Indexes

- CREATE UNIQUE INDEX beta_experiments_key_key ON public.beta_experiments USING btree (key)
- CREATE UNIQUE INDEX beta_experiments_pkey ON public.beta_experiments USING btree (id)

### Triggers

- none

### Policies

- `Admins manage experiments` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `Signed-in users can list experiments` (SELECT, roles={authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- beta_experiment_assignments.experiment_id → beta_experiments
## beta_feedback

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NULL | — |
| kind | text | NOT NULL | — |
| rating | integer | NULL | — |
| subject | text | NULL | — |
| message | text | NOT NULL | — |
| route | text | NULL | — |
| user_agent | text | NULL | — |
| metadata | jsonb | NOT NULL | '{}'::jsonb |
| status | text | NOT NULL | 'open'::text |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `beta_feedback_kind_check`: CHECK ((kind = ANY (ARRAY['bug'::text, 'feature'::text, 'rating'::text, 'improvement'::text, 'other'::text])))
- `beta_feedback_rating_check`: CHECK (((rating >= 1) AND (rating <= 5)))
- `beta_feedback_status_check`: CHECK ((status = ANY (ARRAY['open'::text, 'triaged'::text, 'resolved'::text, 'closed'::text])))
- `beta_feedback_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL
- `beta_feedback_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX beta_feedback_pkey ON public.beta_feedback USING btree (id)
- CREATE INDEX beta_feedback_status_idx ON public.beta_feedback USING btree (status, created_at DESC)
- CREATE INDEX beta_feedback_user_idx ON public.beta_feedback USING btree (user_id, created_at DESC)

### Triggers

- `beta_feedback_touch`: CREATE TRIGGER beta_feedback_touch BEFORE UPDATE ON public.beta_feedback FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `Admins can update feedback` (UPDATE, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role))
- `Admins can view all feedback` (SELECT, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role))
- `Users can submit their own feedback` (INSERT, roles={authenticated}) WITH CHECK (((auth.uid() = user_id) OR (user_id IS NULL)))
- `Users can view their own feedback` (SELECT, roles={authenticated}) USING ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## beta_invite_redemptions

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| invite_id | uuid | NOT NULL | — |
| user_id | uuid | NOT NULL | — |
| redeemed_at | timestamp with time zone | NOT NULL | now() |
| ip_hash | text | NULL | — |
| fraud_score | numeric(4,3) | NOT NULL | 0 |

### Constraints

- `beta_invite_redemptions_invite_id_fkey`: FOREIGN KEY (invite_id) REFERENCES beta_invites(id) ON DELETE CASCADE
- `beta_invite_redemptions_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `beta_invite_redemptions_pkey`: PRIMARY KEY (id)
- `beta_invite_redemptions_invite_id_user_id_key`: UNIQUE (invite_id, user_id)

### Indexes

- CREATE UNIQUE INDEX beta_invite_redemptions_invite_id_user_id_key ON public.beta_invite_redemptions USING btree (invite_id, user_id)
- CREATE UNIQUE INDEX beta_invite_redemptions_pkey ON public.beta_invite_redemptions USING btree (id)

### Triggers

- none

### Policies

- `Admins see all redemptions` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `Users see own redemptions` (SELECT, roles={authenticated}) USING ((user_id = auth.uid()))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## beta_invites

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| code | text | NOT NULL | — |
| email | text | NULL | — |
| tier | beta_invite_tier | NOT NULL | 'early_access'::beta_invite_tier |
| max_uses | integer | NOT NULL | 1 |
| uses | integer | NOT NULL | 0 |
| expires_at | timestamp with time zone | NULL | — |
| campaign | text | NULL | — |
| permissions | jsonb | NOT NULL | '{}'::jsonb |
| created_by | uuid | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `beta_invites_created_by_fkey`: FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL
- `beta_invites_pkey`: PRIMARY KEY (id)
- `beta_invites_code_key`: UNIQUE (code)

### Indexes

- CREATE UNIQUE INDEX beta_invites_code_key ON public.beta_invites USING btree (code)
- CREATE UNIQUE INDEX beta_invites_pkey ON public.beta_invites USING btree (id)

### Triggers

- none

### Policies

- `Admins manage invites` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `Signed-in users can look up an invite` (SELECT, roles={authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- beta_invite_redemptions.invite_id → beta_invites
## beta_referrals

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| referrer_id | uuid | NOT NULL | — |
| referee_id | uuid | NULL | — |
| code | text | NOT NULL | — |
| source | text | NULL | — |
| status | beta_referral_status | NOT NULL | 'pending'::beta_referral_status |
| reward | jsonb | NOT NULL | '{}'::jsonb |
| fraud_score | numeric(4,3) | NOT NULL | 0 |
| created_at | timestamp with time zone | NOT NULL | now() |
| converted_at | timestamp with time zone | NULL | — |

### Constraints

- `beta_referrals_referee_id_fkey`: FOREIGN KEY (referee_id) REFERENCES auth.users(id) ON DELETE SET NULL
- `beta_referrals_referrer_id_fkey`: FOREIGN KEY (referrer_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `beta_referrals_pkey`: PRIMARY KEY (id)
- `beta_referrals_code_referee_id_key`: UNIQUE (code, referee_id)

### Indexes

- CREATE INDEX beta_referrals_code_idx ON public.beta_referrals USING btree (code)
- CREATE UNIQUE INDEX beta_referrals_code_referee_id_key ON public.beta_referrals USING btree (code, referee_id)
- CREATE UNIQUE INDEX beta_referrals_pkey ON public.beta_referrals USING btree (id)
- CREATE INDEX beta_referrals_referrer_idx ON public.beta_referrals USING btree (referrer_id)

### Triggers

- none

### Policies

- `Admins manage referrals` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `Users insert own referrals` (INSERT, roles={authenticated}) WITH CHECK ((referrer_id = auth.uid()))
- `Users see own referrals` (SELECT, roles={authenticated}) USING (((referrer_id = auth.uid()) OR (referee_id = auth.uid())))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## beta_releases

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| version | text | NOT NULL | — |
| build | text | NULL | — |
| environment | text | NOT NULL | 'production'::text |
| commit_sha | text | NULL | — |
| notes | text | NULL | — |
| deployed_at | timestamp with time zone | NOT NULL | now() |
| metrics | jsonb | NOT NULL | '{}'::jsonb |
| active | boolean | NOT NULL | true |

### Constraints

- `beta_releases_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX beta_releases_pkey ON public.beta_releases USING btree (id)

### Triggers

- none

### Policies

- `Admins manage releases` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `Signed-in users read releases` (SELECT, roles={authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## beta_remote_config

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| key | text | NOT NULL | — |
| value | jsonb | NOT NULL | '{}'::jsonb |
| description | text | NULL | — |
| updated_by | uuid | NULL | — |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `beta_remote_config_updated_by_fkey`: FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL
- `beta_remote_config_pkey`: PRIMARY KEY (id)
- `beta_remote_config_key_key`: UNIQUE (key)

### Indexes

- CREATE UNIQUE INDEX beta_remote_config_key_key ON public.beta_remote_config USING btree (key)
- CREATE UNIQUE INDEX beta_remote_config_pkey ON public.beta_remote_config USING btree (id)

### Triggers

- none

### Policies

- `Admins manage remote config` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `Signed-in users read remote config` (SELECT, roles={authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## beta_waitlist

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NULL | — |
| name | text | NOT NULL | — |
| email | text | NOT NULL | — |
| country | text | NULL | — |
| state | text | NULL | — |
| city | text | NULL | — |
| institution | text | NULL | — |
| exam_interests | text[] | NOT NULL | '{}'::text[] |
| preferred_language | text | NULL | — |
| referral_source | text | NULL | — |
| priority | integer | NOT NULL | 0 |
| status | beta_waitlist_status | NOT NULL | 'waiting'::beta_waitlist_status |
| position | integer | NULL | — |
| metadata | jsonb | NOT NULL | '{}'::jsonb |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `beta_waitlist_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL
- `beta_waitlist_pkey`: PRIMARY KEY (id)
- `beta_waitlist_email_key`: UNIQUE (email)

### Indexes

- CREATE UNIQUE INDEX beta_waitlist_email_key ON public.beta_waitlist USING btree (email)
- CREATE UNIQUE INDEX beta_waitlist_pkey ON public.beta_waitlist USING btree (id)

### Triggers

- `beta_waitlist_updated_at`: CREATE TRIGGER beta_waitlist_updated_at BEFORE UPDATE ON public.beta_waitlist FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()

### Policies

- `Admins manage waitlist` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `Anyone can join waitlist` (INSERT, roles={anon,authenticated}) WITH CHECK (((name IS NOT NULL) AND ((length(btrim(name)) >= 1) AND (length(btrim(name)) <= 200)) AND (email IS NOT NULL) AND ((length(email) >= 3) AND (length(email) <= 320)) AND (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'::text) AND (priority = 0) AND (status = 'waiting'::beta_waitlist_status) AND ("position" IS NULL) AND ((user_id IS NULL) OR (user_id = auth.uid()))))
- `Users see own waitlist row` (SELECT, roles={authenticated}) USING ((user_id = auth.uid()))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## bookmarks

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| question_id | uuid | NOT NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `bookmarks_question_id_fkey`: FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
- `bookmarks_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `bookmarks_pkey`: PRIMARY KEY (id)
- `bookmarks_user_id_question_id_key`: UNIQUE (user_id, question_id)

### Indexes

- CREATE UNIQUE INDEX bookmarks_pkey ON public.bookmarks USING btree (id)
- CREATE UNIQUE INDEX bookmarks_user_id_question_id_key ON public.bookmarks USING btree (user_id, question_id)

### Triggers

- none

### Policies

- `bookmarks_own` (ALL, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## categories

- RLS: ENABLED | Rows (live est.): 7

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| slug | text | NOT NULL | — |
| name | text | NOT NULL | — |
| description | text | NULL | — |
| icon | text | NULL | — |
| sort_order | integer | NOT NULL | 0 |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `categories_pkey`: PRIMARY KEY (id)
- `categories_slug_key`: UNIQUE (slug)

### Indexes

- CREATE UNIQUE INDEX categories_pkey ON public.categories USING btree (id)
- CREATE UNIQUE INDEX categories_slug_key ON public.categories USING btree (slug)

### Triggers

- none

### Policies

- `categories_admin_write` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `categories_public_read` (SELECT, roles={anon,authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- subjects.category_id → categories
- certificates.category_id → categories
## celebration_events

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| kind | text | NOT NULL | — |
| payload | jsonb | NOT NULL | '{}'::jsonb |
| seen_at | timestamp with time zone | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `celebration_events_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `celebration_events_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX celebration_events_pkey ON public.celebration_events USING btree (id)
- CREATE INDEX idx_celeb_user_unseen ON public.celebration_events USING btree (user_id) WHERE (seen_at IS NULL)

### Triggers

- none

### Policies

- `own celebrations` (SELECT, roles={authenticated}) USING ((user_id = auth.uid()))
- `own celebrations update` (UPDATE, roles={authenticated}) USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## certificates

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| title | text | NOT NULL | — |
| subtitle | text | NULL | — |
| category_id | uuid | NULL | — |
| serial | text | NOT NULL | ('EDU-'::text \|\| upper(substr(replace((gen_random_uuid())::text, '-'::text, ''::text), 1, 10))) |
| issued_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `certificates_category_id_fkey`: FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
- `certificates_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `certificates_pkey`: PRIMARY KEY (id)
- `certificates_serial_key`: UNIQUE (serial)

### Indexes

- CREATE UNIQUE INDEX certificates_pkey ON public.certificates USING btree (id)
- CREATE UNIQUE INDEX certificates_serial_key ON public.certificates USING btree (serial)
- CREATE INDEX idx_certificates_category ON public.certificates USING btree (category_id)
- CREATE INDEX idx_certificates_user ON public.certificates USING btree (user_id)

### Triggers

- none

### Policies

- `Users insert own certificates` (INSERT, roles={authenticated}) WITH CHECK ((auth.uid() = user_id))
- `Users read own certificates` (SELECT, roles={authenticated}) USING ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## chapters

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| subject_id | uuid | NOT NULL | — |
| slug | text | NOT NULL | — |
| name | text | NOT NULL | — |
| description | text | NULL | — |
| sort_order | integer | NOT NULL | 0 |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `chapters_subject_id_fkey`: FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
- `chapters_pkey`: PRIMARY KEY (id)
- `chapters_subject_id_slug_key`: UNIQUE (subject_id, slug)

### Indexes

- CREATE UNIQUE INDEX chapters_pkey ON public.chapters USING btree (id)
- CREATE UNIQUE INDEX chapters_subject_id_slug_key ON public.chapters USING btree (subject_id, slug)

### Triggers

- none

### Policies

- `chapters_admin_write` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `chapters_public_read` (SELECT, roles={anon,authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- study_notes.chapter_id → chapters
- flashcards.chapter_id → chapters
- quizzes.chapter_id → chapters
- nova_recommendations.chapter_id → chapters
## communities

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| kind | text | NOT NULL | — |
| name | text | NOT NULL | — |
| slug | text | NOT NULL | — |
| country | text | NULL | — |
| metadata | jsonb | NOT NULL | '{}'::jsonb |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `communities_pkey`: PRIMARY KEY (id)
- `communities_slug_key`: UNIQUE (slug)

### Indexes

- CREATE UNIQUE INDEX communities_pkey ON public.communities USING btree (id)
- CREATE UNIQUE INDEX communities_slug_key ON public.communities USING btree (slug)
- CREATE INDEX idx_communities_kind ON public.communities USING btree (kind)

### Triggers

- none

### Policies

- `public read communities` (SELECT, roles={anon,authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- community_memberships.community_id → communities
## community_memberships

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| community_id | uuid | NOT NULL | — |
| role | text | NOT NULL | 'member'::text |
| joined_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `community_memberships_community_id_fkey`: FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE
- `community_memberships_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `community_memberships_pkey`: PRIMARY KEY (id)
- `community_memberships_user_id_community_id_key`: UNIQUE (user_id, community_id)

### Indexes

- CREATE UNIQUE INDEX community_memberships_pkey ON public.community_memberships USING btree (id)
- CREATE UNIQUE INDEX community_memberships_user_id_community_id_key ON public.community_memberships USING btree (user_id, community_id)
- CREATE INDEX idx_cm_community ON public.community_memberships USING btree (community_id)
- CREATE INDEX idx_cm_user ON public.community_memberships USING btree (user_id)

### Triggers

- none

### Policies

- `user reads own memberships` (SELECT, roles={authenticated}) USING ((user_id = auth.uid()))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## concept_edges

- RLS: ENABLED | Rows (live est.): 46

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| from_concept | uuid | NOT NULL | — |
| to_concept | uuid | NOT NULL | — |
| relation | text | NOT NULL | 'prerequisite'::text |
| weight | numeric | NOT NULL | 1.0 |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `concept_edges_check`: CHECK ((from_concept <> to_concept))
- `concept_edges_relation_check`: CHECK ((relation = ANY (ARRAY['prerequisite'::text, 'related'::text, 'extends'::text])))
- `concept_edges_from_concept_fkey`: FOREIGN KEY (from_concept) REFERENCES concepts(id) ON DELETE CASCADE
- `concept_edges_to_concept_fkey`: FOREIGN KEY (to_concept) REFERENCES concepts(id) ON DELETE CASCADE
- `concept_edges_pkey`: PRIMARY KEY (id)
- `concept_edges_from_concept_to_concept_relation_key`: UNIQUE (from_concept, to_concept, relation)

### Indexes

- CREATE UNIQUE INDEX concept_edges_from_concept_to_concept_relation_key ON public.concept_edges USING btree (from_concept, to_concept, relation)
- CREATE INDEX concept_edges_from_idx ON public.concept_edges USING btree (from_concept)
- CREATE UNIQUE INDEX concept_edges_pkey ON public.concept_edges USING btree (id)
- CREATE INDEX concept_edges_to_idx ON public.concept_edges USING btree (to_concept)

### Triggers

- none

### Policies

- `concept edges readable to authenticated` (SELECT, roles={authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## concept_exam_weights

- RLS: ENABLED | Rows (live est.): 156

### Columns

| column | type | nullable | default |
|---|---|---|---|
| concept_id | uuid | NOT NULL | — |
| exam_slug | text | NOT NULL | — |
| weight | integer | NOT NULL | 3 |
| frequency | integer | NOT NULL | 1 |
| notes | text | NULL | — |

### Constraints

- `concept_exam_weights_frequency_check`: CHECK (((frequency >= 1) AND (frequency <= 5)))
- `concept_exam_weights_weight_check`: CHECK (((weight >= 1) AND (weight <= 5)))
- `concept_exam_weights_concept_id_fkey`: FOREIGN KEY (concept_id) REFERENCES concepts(id) ON DELETE CASCADE
- `concept_exam_weights_pkey`: PRIMARY KEY (concept_id, exam_slug)

### Indexes

- CREATE UNIQUE INDEX concept_exam_weights_pkey ON public.concept_exam_weights USING btree (concept_id, exam_slug)

### Triggers

- none

### Policies

- `concept_exam_weights readable to authenticated` (SELECT, roles={authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## concept_memory

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| concept_id | uuid | NOT NULL | — |
| last_studied_at | timestamp with time zone | NULL | — |
| revision_count | integer | NOT NULL | 0 |
| quiz_accuracy | numeric(5,4) | NULL | — |
| flashcard_confidence | numeric(5,4) | NULL | — |
| raman_interactions | integer | NOT NULL | 0 |
| time_spent_seconds | integer | NOT NULL | 0 |
| mastery_score | numeric(5,4) | NULL | — |
| next_review_at | timestamp with time zone | NULL | — |
| metadata | jsonb | NOT NULL | '{}'::jsonb |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `concept_memory_concept_id_fkey`: FOREIGN KEY (concept_id) REFERENCES learning_objects(id) ON DELETE CASCADE
- `concept_memory_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `concept_memory_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX concept_memory_next_review_idx ON public.concept_memory USING btree (user_id, next_review_at)
- CREATE UNIQUE INDEX concept_memory_pkey ON public.concept_memory USING btree (id)
- CREATE UNIQUE INDEX concept_memory_unique_concept ON public.concept_memory USING btree (user_id, concept_id)

### Triggers

- `concept_memory_set_updated_at`: CREATE TRIGGER concept_memory_set_updated_at BEFORE UPDATE ON public.concept_memory FOR EACH ROW EXECUTE FUNCTION set_updated_at()

### Policies

- `own concept_memory — delete` (DELETE, roles={authenticated}) USING ((auth.uid() = user_id))
- `own concept_memory — insert` (INSERT, roles={authenticated}) WITH CHECK ((auth.uid() = user_id))
- `own concept_memory — select` (SELECT, roles={authenticated}) USING ((auth.uid() = user_id))
- `own concept_memory — update` (UPDATE, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## concepts

- RLS: ENABLED | Rows (live est.): 52

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| slug | text | NOT NULL | — |
| title | text | NOT NULL | — |
| subject | text | NOT NULL | — |
| chapter | text | NULL | — |
| description | text | NULL | — |
| difficulty | integer | NOT NULL | 3 |
| importance | integer | NOT NULL | 3 |
| exam_weight | integer | NOT NULL | 3 |
| est_minutes | integer | NOT NULL | 30 |
| mastery_threshold | numeric | NOT NULL | 0.75 |
| source | text | NOT NULL | 'seed'::text |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `concepts_difficulty_check`: CHECK (((difficulty >= 1) AND (difficulty <= 5)))
- `concepts_exam_weight_check`: CHECK (((exam_weight >= 1) AND (exam_weight <= 5)))
- `concepts_importance_check`: CHECK (((importance >= 1) AND (importance <= 5)))
- `concepts_source_check`: CHECK ((source = ANY (ARRAY['seed'::text, 'ai'::text, 'user'::text])))
- `concepts_pkey`: PRIMARY KEY (id)
- `concepts_slug_key`: UNIQUE (slug)

### Indexes

- CREATE INDEX concepts_chapter_idx ON public.concepts USING btree (chapter)
- CREATE UNIQUE INDEX concepts_pkey ON public.concepts USING btree (id)
- CREATE UNIQUE INDEX concepts_slug_key ON public.concepts USING btree (slug)
- CREATE INDEX concepts_subject_idx ON public.concepts USING btree (subject)

### Triggers

- `concepts_touch`: CREATE TRIGGER concepts_touch BEFORE UPDATE ON public.concepts FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `concepts readable to authenticated` (SELECT, roles={authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- concept_edges.from_concept → concepts
- concept_edges.to_concept → concepts
- user_concept_mastery.concept_id → concepts
- concept_exam_weights.concept_id → concepts
- mistakes.concept_id → concepts
- raman_priority_scores.concept_id → concepts
- pyq_questions.concept_id → concepts
- pyq_clusters.concept_id → concepts
- pyq_concept_weights.concept_id → concepts
## content_documents

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| source_id | uuid | NULL | — |
| title | text | NOT NULL | — |
| description | text | NULL | — |
| exam | text | NULL | — |
| subject | text | NULL | — |
| chapter | text | NULL | — |
| language | text | NOT NULL | 'en'::text |
| year | integer | NULL | — |
| document_type | text | NOT NULL | 'syllabus'::text |
| storage_path | text | NOT NULL | — |
| mime_type | text | NULL | — |
| size_bytes | bigint | NULL | — |
| checksum | text | NULL | — |
| version | integer | NOT NULL | 1 |
| parent_document_id | uuid | NULL | — |
| status | text | NOT NULL | 'queued'::text |
| processing_stage | text | NULL | — |
| last_error | text | NULL | — |
| metadata | jsonb | NOT NULL | '{}'::jsonb |
| tags | text[] | NOT NULL | '{}'::text[] |
| quality_scores | jsonb | NOT NULL | '{}'::jsonb |
| page_count | integer | NULL | — |
| ocr_used | boolean | NOT NULL | false |
| extracted_text_length | integer | NULL | — |
| processed_at | timestamp with time zone | NULL | — |
| published_at | timestamp with time zone | NULL | — |
| archived_at | timestamp with time zone | NULL | — |
| uploaded_by | uuid | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |
| review_status | text | NOT NULL | 'pending_review'::text |
| reviewed_by | uuid | NULL | — |
| reviewed_at | timestamp with time zone | NULL | — |
| review_notes | text | NULL | — |

### Constraints

- `content_documents_review_status_check`: CHECK ((review_status = ANY (ARRAY['pending_review'::text, 'approved'::text, 'published'::text, 'rejected'::text, 'archived'::text])))
- `content_documents_status_chk`: CHECK ((status = ANY (ARRAY['queued'::text, 'parsing'::text, 'extracting'::text, 'embedding'::text, 'ready'::text, 'failed'::text, 'archived'::text])))
- `content_documents_parent_document_id_fkey`: FOREIGN KEY (parent_document_id) REFERENCES content_documents(id) ON DELETE SET NULL
- `content_documents_reviewed_by_fkey`: FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE SET NULL
- `content_documents_source_id_fkey`: FOREIGN KEY (source_id) REFERENCES content_sources(id) ON DELETE SET NULL
- `content_documents_uploaded_by_fkey`: FOREIGN KEY (uploaded_by) REFERENCES auth.users(id) ON DELETE SET NULL
- `content_documents_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX content_documents_exam_idx ON public.content_documents USING btree (exam)
- CREATE UNIQUE INDEX content_documents_pkey ON public.content_documents USING btree (id)
- CREATE INDEX content_documents_review_status_idx ON public.content_documents USING btree (review_status)
- CREATE INDEX content_documents_status_idx ON public.content_documents USING btree (status)
- CREATE INDEX content_documents_subject_idx ON public.content_documents USING btree (subject)
- CREATE INDEX content_documents_uploaded_idx ON public.content_documents USING btree (uploaded_by)

### Triggers

- `content_documents_touch`: CREATE TRIGGER content_documents_touch BEFORE UPDATE ON public.content_documents FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `Admins manage documents` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `Authenticated read published documents` (SELECT, roles={authenticated}) USING (((review_status = 'published'::text) AND (status = 'ready'::text)))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- content_documents.parent_document_id → content_documents
- content_ingestion_jobs.document_id → content_documents
- content_extracted_items.document_id → content_documents
- content_review_events.document_id → content_documents
## content_extracted_items

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| document_id | uuid | NOT NULL | — |
| parent_id | uuid | NULL | — |
| kind | text | NOT NULL | — |
| ordinal | integer | NOT NULL | 0 |
| title | text | NULL | — |
| body | text | NULL | — |
| page_start | integer | NULL | — |
| page_end | integer | NULL | — |
| language | text | NOT NULL | 'en'::text |
| data | jsonb | NOT NULL | '{}'::jsonb |
| tags | text[] | NOT NULL | '{}'::text[] |
| confidence | numeric | NULL | — |
| bloom_level | text | NULL | — |
| difficulty | text | NULL | — |
| importance_score | numeric | NULL | — |
| embedding | vector(1536) | NULL | — |
| approved | boolean | NOT NULL | false |
| approved_by | uuid | NULL | — |
| approved_at | timestamp with time zone | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |
| promotion_status | text | NULL | — |
| pyq_question_id | uuid | NULL | — |

### Constraints

- `content_extracted_items_promotion_status_check`: CHECK ((promotion_status = ANY (ARRAY['pending'::text, 'promoted'::text, 'skipped'::text])))
- `extracted_kind_chk`: CHECK ((kind = ANY (ARRAY['chapter'::text, 'topic'::text, 'subtopic'::text, 'concept'::text, 'question'::text, 'answer'::text, 'explanation'::text, 'definition'::text, 'formula'::text, 'example'::text, 'case_study'::text, 'diagram'::text, 'fact'::text, 'learning_objective'::text, 'pyq'::text])))
- `content_extracted_items_approved_by_fkey`: FOREIGN KEY (approved_by) REFERENCES auth.users(id) ON DELETE SET NULL
- `content_extracted_items_document_id_fkey`: FOREIGN KEY (document_id) REFERENCES content_documents(id) ON DELETE CASCADE
- `content_extracted_items_parent_id_fkey`: FOREIGN KEY (parent_id) REFERENCES content_extracted_items(id) ON DELETE CASCADE
- `content_extracted_items_pyq_question_id_fkey`: FOREIGN KEY (pyq_question_id) REFERENCES pyq_questions(id) ON DELETE SET NULL
- `content_extracted_items_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX content_extracted_items_pkey ON public.content_extracted_items USING btree (id)
- CREATE INDEX extracted_document_idx ON public.content_extracted_items USING btree (document_id, ordinal)
- CREATE INDEX extracted_embedding_idx ON public.content_extracted_items USING hnsw (embedding vector_cosine_ops)
- CREATE INDEX extracted_kind_idx ON public.content_extracted_items USING btree (kind)
- CREATE INDEX extracted_parent_idx ON public.content_extracted_items USING btree (parent_id)
- CREATE INDEX idx_extracted_pyq_status ON public.content_extracted_items USING btree (promotion_status) WHERE (kind = 'pyq'::text)
- CREATE UNIQUE INDEX uq_extracted_pyq_link ON public.content_extracted_items USING btree (pyq_question_id) WHERE (pyq_question_id IS NOT NULL)

### Triggers

- `content_extracted_touch`: CREATE TRIGGER content_extracted_touch BEFORE UPDATE ON public.content_extracted_items FOR EACH ROW EXECUTE FUNCTION touch_updated_at()
- `trg_extracted_pyq_status`: CREATE TRIGGER trg_extracted_pyq_status BEFORE INSERT ON public.content_extracted_items FOR EACH ROW EXECUTE FUNCTION tg_extracted_pyq_default_status()

### Policies

- `Admins manage extracted items` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `Authenticated read published approved items` (SELECT, roles={authenticated}) USING (((approved = true) AND (EXISTS ( SELECT 1
   FROM content_documents d
  WHERE ((d.id = content_extracted_items.document_id) AND (d.review_status = 'published'::text) AND (d.status = 'ready'::text))))))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- content_extracted_items.parent_id → content_extracted_items
## content_ingestion_jobs

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| document_id | uuid | NOT NULL | — |
| stage | text | NOT NULL | — |
| status | text | NOT NULL | 'queued'::text |
| priority | integer | NOT NULL | 100 |
| attempts | integer | NOT NULL | 0 |
| max_attempts | integer | NOT NULL | 3 |
| payload | jsonb | NOT NULL | '{}'::jsonb |
| result | jsonb | NULL | — |
| last_error | text | NULL | — |
| scheduled_at | timestamp with time zone | NOT NULL | now() |
| leased_at | timestamp with time zone | NULL | — |
| lease_token | uuid | NULL | — |
| started_at | timestamp with time zone | NULL | — |
| completed_at | timestamp with time zone | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |
| progress_percentage | integer | NOT NULL | 0 |
| current_stage_label | text | NULL | — |
| estimated_remaining_secs | integer | NULL | — |
| last_heartbeat | timestamp with time zone | NULL | — |
| cancel_requested | boolean | NOT NULL | false |
| cancelled_at | timestamp with time zone | NULL | — |
| failure_category | text | NULL | — |
| failure_meta | jsonb | NULL | — |
| queue_wait_ms | integer | NULL | — |
| execution_ms | integer | NULL | — |
| heartbeat_latency_ms | integer | NULL | — |

### Constraints

- `jobs_stage_chk`: CHECK ((stage = ANY (ARRAY['parse'::text, 'extract'::text, 'embed'::text, 'enrich'::text, 'index'::text, 'pyq_extract'::text])))
- `jobs_status_chk`: CHECK ((status = ANY (ARRAY['queued'::text, 'leased'::text, 'running'::text, 'succeeded'::text, 'failed'::text, 'cancelled'::text])))
- `content_ingestion_jobs_document_id_fkey`: FOREIGN KEY (document_id) REFERENCES content_documents(id) ON DELETE CASCADE
- `content_ingestion_jobs_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX content_ingestion_jobs_heartbeat_idx ON public.content_ingestion_jobs USING btree (last_heartbeat) WHERE (status = ANY (ARRAY['leased'::text, 'running'::text, 'retrying'::text]))
- CREATE UNIQUE INDEX content_ingestion_jobs_pkey ON public.content_ingestion_jobs USING btree (id)
- CREATE INDEX jobs_document_idx ON public.content_ingestion_jobs USING btree (document_id)
- CREATE INDEX jobs_leased_idx ON public.content_ingestion_jobs USING btree (leased_at) WHERE (status = 'leased'::text)
- CREATE INDEX jobs_ready_idx ON public.content_ingestion_jobs USING btree (status, priority, scheduled_at) WHERE (status = 'queued'::text)

### Triggers

- `content_jobs_touch`: CREATE TRIGGER content_jobs_touch BEFORE UPDATE ON public.content_ingestion_jobs FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `Admins manage jobs` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## content_review_events

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| document_id | uuid | NOT NULL | — |
| actor_id | uuid | NULL | — |
| action | text | NOT NULL | — |
| from_status | text | NULL | — |
| to_status | text | NOT NULL | — |
| notes | text | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `content_review_events_action_check`: CHECK ((action = ANY (ARRAY['submit'::text, 'approve'::text, 'publish'::text, 'reject'::text, 'archive'::text, 'reopen'::text, 'edit'::text])))
- `content_review_events_actor_id_fkey`: FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE SET NULL
- `content_review_events_document_id_fkey`: FOREIGN KEY (document_id) REFERENCES content_documents(id) ON DELETE CASCADE
- `content_review_events_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX content_review_events_document_idx ON public.content_review_events USING btree (document_id, created_at DESC)
- CREATE UNIQUE INDEX content_review_events_pkey ON public.content_review_events USING btree (id)

### Triggers

- none

### Policies

- `Admins can insert review events` (INSERT, roles={authenticated}) WITH CHECK ((has_role(auth.uid(), 'admin'::app_role) AND (actor_id = auth.uid())))
- `Admins can view review events` (SELECT, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## content_sources

- RLS: ENABLED | Rows (live est.): 21

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| slug | text | NOT NULL | — |
| name | text | NOT NULL | — |
| authority | text | NULL | — |
| category | text | NULL | — |
| homepage_url | text | NULL | — |
| metadata | jsonb | NOT NULL | '{}'::jsonb |
| is_active | boolean | NOT NULL | true |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `content_sources_pkey`: PRIMARY KEY (id)
- `content_sources_slug_key`: UNIQUE (slug)

### Indexes

- CREATE UNIQUE INDEX content_sources_pkey ON public.content_sources USING btree (id)
- CREATE UNIQUE INDEX content_sources_slug_key ON public.content_sources USING btree (slug)

### Triggers

- `content_sources_touch`: CREATE TRIGGER content_sources_touch BEFORE UPDATE ON public.content_sources FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `Admins manage source catalog` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `Signed-in users read source catalog` (SELECT, roles={authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- content_documents.source_id → content_sources
## daily_challenges

- RLS: ENABLED | Rows (live est.): 2

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| challenge_date | date | NOT NULL | — |
| title | text | NOT NULL | — |
| description | text | NULL | — |
| challenge_type | text | NOT NULL | 'quiz'::text |
| target_value | integer | NOT NULL | 1 |
| xp_reward | integer | NOT NULL | 50 |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `daily_challenges_pkey`: PRIMARY KEY (id)
- `daily_challenges_challenge_date_title_key`: UNIQUE (challenge_date, title)

### Indexes

- CREATE UNIQUE INDEX daily_challenges_challenge_date_title_key ON public.daily_challenges USING btree (challenge_date, title)
- CREATE UNIQUE INDEX daily_challenges_pkey ON public.daily_challenges USING btree (id)

### Triggers

- none

### Policies

- `Admins manage daily challenges` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `Anyone authed reads daily challenges` (SELECT, roles={authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- user_daily_challenges.challenge_id → daily_challenges
## daily_missions

- RLS: ENABLED | Rows (live est.): 42

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| mission_date | date | NOT NULL | — |
| title | text | NOT NULL | — |
| summary | text | NULL | — |
| tasks | jsonb | NOT NULL | '[]'::jsonb |
| estimated_minutes | integer | NULL | — |
| difficulty | text | NULL | — |
| generated_by | text | NOT NULL | 'ai'::text |
| status | text | NOT NULL | 'active'::text |
| completed_at | timestamp with time zone | NULL | — |
| updated_at | timestamp with time zone | NOT NULL | now() |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `daily_missions_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `daily_missions_pkey`: PRIMARY KEY (id)
- `daily_missions_user_id_mission_date_key`: UNIQUE (user_id, mission_date)

### Indexes

- CREATE UNIQUE INDEX daily_missions_pkey ON public.daily_missions USING btree (id)
- CREATE UNIQUE INDEX daily_missions_user_id_mission_date_key ON public.daily_missions USING btree (user_id, mission_date)

### Triggers

- `trg_daily_missions_updated_at`: CREATE TRIGGER trg_daily_missions_updated_at BEFORE UPDATE ON public.daily_missions FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `own missions delete` (DELETE, roles={public}) USING ((auth.uid() = user_id))
- `own missions insert` (INSERT, roles={public}) WITH CHECK ((auth.uid() = user_id))
- `own missions select` (SELECT, roles={public}) USING ((auth.uid() = user_id))
- `own missions update` (UPDATE, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## document_concepts

- RLS: ENABLED | Rows (live est.): 6

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| document_id | uuid | NOT NULL | — |
| knowledge_id | uuid | NOT NULL | — |
| concept_key | text | NOT NULL | — |
| name | text | NOT NULL | — |
| subject | text | NULL | — |
| chapter | text | NULL | — |
| topic | text | NULL | — |
| difficulty | text | NULL | — |
| importance | numeric(4,3) | NULL | — |
| payload | jsonb | NOT NULL | '{}'::jsonb |
| citations | jsonb | NOT NULL | '[]'::jsonb |
| confidence | numeric(4,3) | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `document_concepts_difficulty_check`: CHECK ((difficulty = ANY (ARRAY['beginner'::text, 'intermediate'::text, 'advanced'::text, 'expert'::text])))
- `document_concepts_document_id_fkey`: FOREIGN KEY (document_id) REFERENCES pdf_documents(id) ON DELETE CASCADE
- `document_concepts_knowledge_id_fkey`: FOREIGN KEY (knowledge_id) REFERENCES document_knowledge(id) ON DELETE CASCADE
- `document_concepts_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `document_concepts_pkey`: PRIMARY KEY (id)
- `document_concepts_knowledge_id_concept_key_key`: UNIQUE (knowledge_id, concept_key)

### Indexes

- CREATE UNIQUE INDEX document_concepts_knowledge_id_concept_key_key ON public.document_concepts USING btree (knowledge_id, concept_key)
- CREATE UNIQUE INDEX document_concepts_pkey ON public.document_concepts USING btree (id)
- CREATE INDEX idx_document_concepts_document ON public.document_concepts USING btree (document_id)
- CREATE INDEX idx_document_concepts_subject ON public.document_concepts USING btree (subject)
- CREATE INDEX idx_document_concepts_user ON public.document_concepts USING btree (user_id)

### Triggers

- none

### Policies

- `own document_concepts - delete` (DELETE, roles={authenticated}) USING ((auth.uid() = user_id))
- `own document_concepts - insert` (INSERT, roles={authenticated}) WITH CHECK ((auth.uid() = user_id))
- `own document_concepts - select` (SELECT, roles={authenticated}) USING ((auth.uid() = user_id))
- `own document_concepts - update` (UPDATE, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## document_knowledge

- RLS: ENABLED | Rows (live est.): 1

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| document_id | uuid | NOT NULL | — |
| status | text | NOT NULL | 'pending'::text |
| agent_version | text | NOT NULL | 'raman-doc-reader/v2'::text |
| model_id | text | NULL | — |
| metadata | jsonb | NOT NULL | '{}'::jsonb |
| structure | jsonb | NOT NULL | '{}'::jsonb |
| knowledge_graph | jsonb | NOT NULL | '{}'::jsonb |
| chunk_plan | jsonb | NOT NULL | '[]'::jsonb |
| search_index | jsonb | NOT NULL | '{}'::jsonb |
| citations | jsonb | NOT NULL | '[]'::jsonb |
| canonical | jsonb | NOT NULL | '{}'::jsonb |
| confidence | jsonb | NOT NULL | '{}'::jsonb |
| quality | jsonb | NOT NULL | '{}'::jsonb |
| overall_confidence | numeric(4,3) | NULL | — |
| error | text | NULL | — |
| processing_metrics | jsonb | NOT NULL | '{}'::jsonb |
| processed_at | timestamp with time zone | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |
| processing_stage | text | NULL | — |
| stage_progress | numeric(4,3) | NULL | — |
| stage_message | text | NULL | — |

### Constraints

- `document_knowledge_status_check`: CHECK ((status = ANY (ARRAY['pending'::text, 'processing'::text, 'ready'::text, 'low_confidence'::text, 'failed'::text])))
- `document_knowledge_document_id_fkey`: FOREIGN KEY (document_id) REFERENCES pdf_documents(id) ON DELETE CASCADE
- `document_knowledge_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `document_knowledge_pkey`: PRIMARY KEY (id)
- `document_knowledge_document_id_agent_version_key`: UNIQUE (document_id, agent_version)

### Indexes

- CREATE UNIQUE INDEX document_knowledge_document_id_agent_version_key ON public.document_knowledge USING btree (document_id, agent_version)
- CREATE UNIQUE INDEX document_knowledge_pkey ON public.document_knowledge USING btree (id)
- CREATE INDEX idx_document_knowledge_document ON public.document_knowledge USING btree (document_id)
- CREATE INDEX idx_document_knowledge_status ON public.document_knowledge USING btree (status)
- CREATE INDEX idx_document_knowledge_user ON public.document_knowledge USING btree (user_id)

### Triggers

- `trg_document_knowledge_updated`: CREATE TRIGGER trg_document_knowledge_updated BEFORE UPDATE ON public.document_knowledge FOR EACH ROW EXECUTE FUNCTION set_updated_at()

### Policies

- `own document_knowledge - delete` (DELETE, roles={authenticated}) USING ((auth.uid() = user_id))
- `own document_knowledge - insert` (INSERT, roles={authenticated}) WITH CHECK ((auth.uid() = user_id))
- `own document_knowledge - select` (SELECT, roles={authenticated}) USING ((auth.uid() = user_id))
- `own document_knowledge - update` (UPDATE, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- document_questions.knowledge_id → document_knowledge
- document_concepts.knowledge_id → document_knowledge
## document_questions

- RLS: ENABLED | Rows (live est.): 1

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| document_id | uuid | NOT NULL | — |
| knowledge_id | uuid | NOT NULL | — |
| question_key | text | NOT NULL | — |
| question_type | text | NULL | — |
| question | text | NOT NULL | — |
| options | jsonb | NULL | — |
| correct_answer | jsonb | NULL | — |
| explanation | text | NULL | — |
| topic | text | NULL | — |
| chapter | text | NULL | — |
| exam | text | NULL | — |
| year | integer | NULL | — |
| marks | numeric(6,2) | NULL | — |
| negative_marking | numeric(6,2) | NULL | — |
| difficulty | text | NULL | — |
| is_pyq | boolean | NOT NULL | false |
| citations | jsonb | NOT NULL | '[]'::jsonb |
| confidence | numeric(4,3) | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `document_questions_difficulty_check`: CHECK ((difficulty = ANY (ARRAY['beginner'::text, 'intermediate'::text, 'advanced'::text, 'expert'::text])))
- `document_questions_document_id_fkey`: FOREIGN KEY (document_id) REFERENCES pdf_documents(id) ON DELETE CASCADE
- `document_questions_knowledge_id_fkey`: FOREIGN KEY (knowledge_id) REFERENCES document_knowledge(id) ON DELETE CASCADE
- `document_questions_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `document_questions_pkey`: PRIMARY KEY (id)
- `document_questions_knowledge_id_question_key_key`: UNIQUE (knowledge_id, question_key)

### Indexes

- CREATE UNIQUE INDEX document_questions_knowledge_id_question_key_key ON public.document_questions USING btree (knowledge_id, question_key)
- CREATE UNIQUE INDEX document_questions_pkey ON public.document_questions USING btree (id)
- CREATE INDEX idx_document_questions_document ON public.document_questions USING btree (document_id)
- CREATE INDEX idx_document_questions_exam ON public.document_questions USING btree (exam)
- CREATE INDEX idx_document_questions_pyq ON public.document_questions USING btree (is_pyq)
- CREATE INDEX idx_document_questions_user ON public.document_questions USING btree (user_id)

### Triggers

- none

### Policies

- `own document_questions - delete` (DELETE, roles={authenticated}) USING ((auth.uid() = user_id))
- `own document_questions - insert` (INSERT, roles={authenticated}) WITH CHECK ((auth.uid() = user_id))
- `own document_questions - select` (SELECT, roles={authenticated}) USING ((auth.uid() = user_id))
- `own document_questions - update` (UPDATE, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## exam_architect_runs

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| exam_id | uuid | NOT NULL | — |
| intelligence_id | uuid | NULL | — |
| triggered_by | uuid | NULL | — |
| trigger_reason | text | NULL | — |
| status | text | NOT NULL | 'pending'::text |
| model | text | NULL | — |
| prompt_version | text | NULL | — |
| stages | jsonb | NOT NULL | '[]'::jsonb |
| cache_hits | integer | NOT NULL | 0 |
| cache_misses | integer | NOT NULL | 0 |
| validation_errors | jsonb | NOT NULL | '[]'::jsonb |
| retry_count | integer | NOT NULL | 0 |
| total_tokens | integer | NULL | — |
| estimated_cost_usd | numeric(10,6) | NULL | — |
| total_runtime_ms | integer | NULL | — |
| generated_version | integer | NULL | — |
| rollback_target_version | integer | NULL | — |
| output_summary | jsonb | NOT NULL | '{}'::jsonb |
| error | text | NULL | — |
| started_at | timestamp with time zone | NOT NULL | now() |
| completed_at | timestamp with time zone | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `exam_architect_runs_exam_id_fkey`: FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
- `exam_architect_runs_intelligence_id_fkey`: FOREIGN KEY (intelligence_id) REFERENCES exam_intelligence(id) ON DELETE SET NULL
- `exam_architect_runs_triggered_by_fkey`: FOREIGN KEY (triggered_by) REFERENCES auth.users(id) ON DELETE SET NULL
- `exam_architect_runs_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX architect_runs_exam_idx ON public.exam_architect_runs USING btree (exam_id)
- CREATE INDEX architect_runs_started_idx ON public.exam_architect_runs USING btree (started_at DESC)
- CREATE INDEX architect_runs_status_idx ON public.exam_architect_runs USING btree (status)
- CREATE UNIQUE INDEX exam_architect_runs_pkey ON public.exam_architect_runs USING btree (id)

### Triggers

- `architect_runs_touch`: CREATE TRIGGER architect_runs_touch BEFORE UPDATE ON public.exam_architect_runs FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `Admins manage architect runs` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `Admins view architect runs` (SELECT, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## exam_bookmarks

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| exam_id | uuid | NOT NULL | — |
| item_type | text | NOT NULL | — |
| item_ref | uuid | NULL | — |
| label | text | NULL | — |
| metadata | jsonb | NOT NULL | '{}'::jsonb |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `exam_bookmarks_exam_id_fkey`: FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
- `exam_bookmarks_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `exam_bookmarks_pkey`: PRIMARY KEY (id)
- `exam_bookmarks_user_id_exam_id_item_type_item_ref_key`: UNIQUE (user_id, exam_id, item_type, item_ref)

### Indexes

- CREATE UNIQUE INDEX exam_bookmarks_pkey ON public.exam_bookmarks USING btree (id)
- CREATE UNIQUE INDEX exam_bookmarks_user_id_exam_id_item_type_item_ref_key ON public.exam_bookmarks USING btree (user_id, exam_id, item_type, item_ref)
- CREATE INDEX idx_exam_bookmarks_user ON public.exam_bookmarks USING btree (user_id, exam_id)

### Triggers

- `trg_exam_bookmarks_updated`: CREATE TRIGGER trg_exam_bookmarks_updated BEFORE UPDATE ON public.exam_bookmarks FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()

### Policies

- `Users manage own bookmarks` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## exam_categories

- RLS: ENABLED | Rows (live est.): 7

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| slug | text | NOT NULL | — |
| name | text | NOT NULL | — |
| description | text | NULL | — |
| icon | text | NULL | — |
| sort_order | integer | NOT NULL | 0 |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `exam_categories_pkey`: PRIMARY KEY (id)
- `exam_categories_slug_key`: UNIQUE (slug)

### Indexes

- CREATE UNIQUE INDEX exam_categories_pkey ON public.exam_categories USING btree (id)
- CREATE UNIQUE INDEX exam_categories_slug_key ON public.exam_categories USING btree (slug)

### Triggers

- none

### Policies

- `Exam categories are public` (SELECT, roles={public}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- exams.category_id → exam_categories
## exam_chapters

- RLS: ENABLED | Rows (live est.): 37

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| subject_id | uuid | NOT NULL | — |
| name | text | NOT NULL | — |
| weightage | numeric | NULL | — |
| importance | integer | NULL | — |
| sort_order | integer | NOT NULL | 0 |

### Constraints

- `exam_chapters_subject_id_fkey`: FOREIGN KEY (subject_id) REFERENCES exam_subjects(id) ON DELETE CASCADE
- `exam_chapters_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX exam_chapters_pkey ON public.exam_chapters USING btree (id)
- CREATE INDEX exam_chapters_subject_idx ON public.exam_chapters USING btree (subject_id)

### Triggers

- none

### Policies

- `Exam chapters are public` (SELECT, roles={public}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- exam_topics.chapter_id → exam_chapters
- user_exam_selection.current_chapter_id → exam_chapters
- pyq_questions.chapter_id → exam_chapters
- pyq_clusters.chapter_id → exam_chapters
- pyq_concept_weights.chapter_id → exam_chapters
- pyq_yearly_stats.chapter_id → exam_chapters
## exam_cutoffs

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| exam_id | uuid | NOT NULL | — |
| year | integer | NOT NULL | — |
| category | text | NOT NULL | — |
| stage | text | NULL | — |
| cutoff_marks | numeric | NULL | — |
| cutoff_percentile | numeric | NULL | — |
| total_vacancies | integer | NULL | — |
| notes | text | NULL | — |
| source | text | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `exam_cutoffs_exam_id_fkey`: FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
- `exam_cutoffs_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX exam_cutoffs_pkey ON public.exam_cutoffs USING btree (id)
- CREATE INDEX idx_exam_cutoffs_exam_year ON public.exam_cutoffs USING btree (exam_id, year DESC)

### Triggers

- `trg_exam_cutoffs_updated`: CREATE TRIGGER trg_exam_cutoffs_updated BEFORE UPDATE ON public.exam_cutoffs FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()

### Policies

- `Admins manage cutoffs` (ALL, roles={public}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `Anyone can view cutoffs` (SELECT, roles={public}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## exam_eligibility_rules

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| exam_id | uuid | NOT NULL | — |
| rule_type | text | NOT NULL | — |
| criteria | jsonb | NOT NULL | '{}'::jsonb |
| description | text | NULL | — |
| priority | integer | NOT NULL | 100 |
| is_active | boolean | NOT NULL | true |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `exam_eligibility_rules_exam_id_fkey`: FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
- `exam_eligibility_rules_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX exam_eligibility_rules_pkey ON public.exam_eligibility_rules USING btree (id)
- CREATE INDEX idx_exam_eligibility_exam ON public.exam_eligibility_rules USING btree (exam_id, priority)

### Triggers

- `trg_exam_eligibility_updated`: CREATE TRIGGER trg_exam_eligibility_updated BEFORE UPDATE ON public.exam_eligibility_rules FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()

### Policies

- `Admins manage eligibility rules` (ALL, roles={public}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `Anyone can view eligibility rules` (SELECT, roles={public}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## exam_embeddings

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| exam_id | uuid | NOT NULL | — |
| intelligence_id | uuid | NULL | — |
| node_type | text | NOT NULL | — |
| node_key | text | NOT NULL | — |
| node_label | text | NULL | — |
| content | text | NOT NULL | — |
| embedding | vector(768) | NULL | — |
| metadata | jsonb | NOT NULL | '{}'::jsonb |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `exam_embeddings_exam_id_fkey`: FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
- `exam_embeddings_intelligence_id_fkey`: FOREIGN KEY (intelligence_id) REFERENCES exam_intelligence(id) ON DELETE CASCADE
- `exam_embeddings_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX exam_embeddings_exam_idx ON public.exam_embeddings USING btree (exam_id)
- CREATE INDEX exam_embeddings_intel_idx ON public.exam_embeddings USING btree (intelligence_id)
- CREATE UNIQUE INDEX exam_embeddings_pkey ON public.exam_embeddings USING btree (id)
- CREATE INDEX exam_embeddings_type_idx ON public.exam_embeddings USING btree (node_type)

### Triggers

- none

### Policies

- `Admins manage exam embeddings` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `Exam embeddings readable by authenticated` (SELECT, roles={authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## exam_intelligence

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| exam_id | uuid | NOT NULL | — |
| version | integer | NOT NULL | — |
| syllabus_version | text | NULL | — |
| pattern_version | text | NULL | — |
| prompt_version | text | NOT NULL | 'architect/v1'::text |
| source_model | text | NULL | — |
| status | text | NOT NULL | 'draft'::text |
| is_latest | boolean | NOT NULL | false |
| confidence_score | numeric(4,3) | NULL | — |
| basic_details | jsonb | NOT NULL | '{}'::jsonb |
| eligibility | jsonb | NOT NULL | '{}'::jsonb |
| selection_process | jsonb | NOT NULL | '{}'::jsonb |
| exam_pattern | jsonb | NOT NULL | '{}'::jsonb |
| syllabus_graph | jsonb | NOT NULL | '{}'::jsonb |
| topic_metadata | jsonb | NOT NULL | '{}'::jsonb |
| pyq_intelligence | jsonb | NOT NULL | '{}'::jsonb |
| knowledge_graph | jsonb | NOT NULL | '{}'::jsonb |
| roadmaps | jsonb | NOT NULL | '{}'::jsonb |
| analytics | jsonb | NOT NULL | '{}'::jsonb |
| ai_recommendations | jsonb | NOT NULL | '{}'::jsonb |
| books | jsonb | NOT NULL | '{}'::jsonb |
| resources | jsonb | NOT NULL | '{}'::jsonb |
| current_affairs | jsonb | NOT NULL | '{}'::jsonb |
| validation_report | jsonb | NOT NULL | '{}'::jsonb |
| metadata | jsonb | NOT NULL | '{}'::jsonb |
| generated_at | timestamp with time zone | NOT NULL | now() |
| published_at | timestamp with time zone | NULL | — |
| created_by | uuid | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `exam_intelligence_created_by_fkey`: FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL
- `exam_intelligence_exam_id_fkey`: FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
- `exam_intelligence_pkey`: PRIMARY KEY (id)
- `exam_intelligence_exam_id_version_key`: UNIQUE (exam_id, version)

### Indexes

- CREATE UNIQUE INDEX exam_intelligence_exam_id_version_key ON public.exam_intelligence USING btree (exam_id, version)
- CREATE INDEX exam_intelligence_exam_idx ON public.exam_intelligence USING btree (exam_id)
- CREATE INDEX exam_intelligence_latest_idx ON public.exam_intelligence USING btree (exam_id) WHERE (is_latest = true)
- CREATE UNIQUE INDEX exam_intelligence_pkey ON public.exam_intelligence USING btree (id)
- CREATE INDEX exam_intelligence_status_idx ON public.exam_intelligence USING btree (status)

### Triggers

- `exam_intelligence_touch`: CREATE TRIGGER exam_intelligence_touch BEFORE UPDATE ON public.exam_intelligence FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `Admins manage exam intelligence` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `Published exam intelligence is public` (SELECT, roles={public}) USING (((status = 'published'::text) OR (status = 'superseded'::text) OR (status = 'rolled_back'::text)))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- exam_knowledge_graph.intelligence_id → exam_intelligence
- exam_embeddings.intelligence_id → exam_intelligence
- exam_architect_runs.intelligence_id → exam_intelligence
## exam_knowledge_graph

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| intelligence_id | uuid | NOT NULL | — |
| exam_id | uuid | NOT NULL | — |
| from_node_key | text | NOT NULL | — |
| to_node_key | text | NOT NULL | — |
| from_node_type | text | NOT NULL | — |
| to_node_type | text | NOT NULL | — |
| relation_type | text | NOT NULL | — |
| weight | numeric(4,3) | NULL | 0.5 |
| confidence | numeric(4,3) | NULL | 0.5 |
| source | text | NULL | 'ai-derived'::text |
| metadata | jsonb | NOT NULL | '{}'::jsonb |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `exam_knowledge_graph_exam_id_fkey`: FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
- `exam_knowledge_graph_intelligence_id_fkey`: FOREIGN KEY (intelligence_id) REFERENCES exam_intelligence(id) ON DELETE CASCADE
- `exam_knowledge_graph_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX ekg_exam_idx ON public.exam_knowledge_graph USING btree (exam_id)
- CREATE INDEX ekg_from_idx ON public.exam_knowledge_graph USING btree (from_node_key)
- CREATE INDEX ekg_intel_idx ON public.exam_knowledge_graph USING btree (intelligence_id)
- CREATE INDEX ekg_relation_idx ON public.exam_knowledge_graph USING btree (relation_type)
- CREATE INDEX ekg_to_idx ON public.exam_knowledge_graph USING btree (to_node_key)
- CREATE UNIQUE INDEX exam_knowledge_graph_pkey ON public.exam_knowledge_graph USING btree (id)

### Triggers

- none

### Policies

- `Admins manage exam knowledge graph` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `Exam knowledge graph is public` (SELECT, roles={public}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## exam_notifications

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| exam_id | uuid | NULL | — |
| category | text | NOT NULL | — |
| title | text | NOT NULL | — |
| summary | text | NULL | — |
| body | text | NULL | — |
| official_url | text | NULL | — |
| important_dates | jsonb | NOT NULL | '[]'::jsonb |
| vacancies_total | integer | NULL | — |
| eligibility | text | NULL | — |
| event_date | timestamp with time zone | NULL | — |
| status | text | NOT NULL | 'draft'::text |
| featured | boolean | NOT NULL | false |
| source | text | NOT NULL | 'admin'::text |
| source_ref | text | NULL | — |
| ai_summary | text | NULL | — |
| created_by | uuid | NULL | — |
| published_at | timestamp with time zone | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |
| impact | text | NULL | — |
| priority | integer | NOT NULL | 100 |
| deadline | timestamp with time zone | NULL | — |
| content_hash | text | NULL | — |
| source_provider | text | NULL | — |
| source_url | text | NULL | — |
| notification_type | text | NULL | — |
| application_start | timestamp with time zone | NULL | — |
| application_end | timestamp with time zone | NULL | — |
| apply_url | text | NULL | — |
| raw_payload | jsonb | NULL | — |
| version | integer | NOT NULL | 1 |
| last_seen_at | timestamp with time zone | NULL | — |

### Constraints

- `exam_notifications_created_by_fkey`: FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL
- `exam_notifications_exam_id_fkey`: FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
- `exam_notifications_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX exam_notifications_content_hash_key ON public.exam_notifications USING btree (content_hash) WHERE (content_hash IS NOT NULL)
- CREATE UNIQUE INDEX exam_notifications_pkey ON public.exam_notifications USING btree (id)
- CREATE INDEX idx_exam_notifications_app_window ON public.exam_notifications USING btree (application_start, application_end)
- CREATE INDEX idx_exam_notifications_event_date ON public.exam_notifications USING btree (event_date)
- CREATE INDEX idx_exam_notifications_exam ON public.exam_notifications USING btree (exam_id)
- CREATE INDEX idx_exam_notifications_provider ON public.exam_notifications USING btree (source_provider)
- CREATE INDEX idx_exam_notifications_status_published ON public.exam_notifications USING btree (status, published_at DESC)

### Triggers

- `exam_notifications_updated_at`: CREATE TRIGGER exam_notifications_updated_at BEFORE UPDATE ON public.exam_notifications FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `admins delete notifications` (DELETE, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role))
- `admins insert notifications` (INSERT, roles={authenticated}) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `admins read all notifications` (SELECT, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role))
- `admins update notifications` (UPDATE, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `read published notifications` (SELECT, roles={authenticated}) USING ((status = 'published'::text))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## exam_roadmap_milestones

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| exam_id | uuid | NOT NULL | — |
| stage | text | NOT NULL | — |
| sort_order | integer | NOT NULL | 0 |
| title | text | NOT NULL | — |
| description | text | NULL | — |
| typical_duration_days | integer | NULL | — |
| resources | jsonb | NOT NULL | '[]'::jsonb |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `exam_roadmap_milestones_exam_id_fkey`: FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
- `exam_roadmap_milestones_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX exam_roadmap_milestones_pkey ON public.exam_roadmap_milestones USING btree (id)
- CREATE INDEX idx_exam_roadmap_exam ON public.exam_roadmap_milestones USING btree (exam_id, sort_order)

### Triggers

- `trg_exam_roadmap_updated`: CREATE TRIGGER trg_exam_roadmap_updated BEFORE UPDATE ON public.exam_roadmap_milestones FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()

### Policies

- `Admins manage roadmap milestones` (ALL, roles={public}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `Anyone can view roadmap milestones` (SELECT, roles={public}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## exam_subjects

- RLS: ENABLED | Rows (live est.): 8

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| exam_id | uuid | NOT NULL | — |
| name | text | NOT NULL | — |
| weightage | numeric | NULL | — |
| sort_order | integer | NOT NULL | 0 |

### Constraints

- `exam_subjects_exam_id_fkey`: FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
- `exam_subjects_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX exam_subjects_exam_idx ON public.exam_subjects USING btree (exam_id)
- CREATE UNIQUE INDEX exam_subjects_pkey ON public.exam_subjects USING btree (id)

### Triggers

- none

### Policies

- `Exam subjects are public` (SELECT, roles={public}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- exam_chapters.subject_id → exam_subjects
- user_exam_selection.current_subject_id → exam_subjects
- pyq_questions.subject_id → exam_subjects
- pyq_clusters.subject_id → exam_subjects
- pyq_concept_weights.subject_id → exam_subjects
- pyq_yearly_stats.subject_id → exam_subjects
## exam_topics

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| chapter_id | uuid | NOT NULL | — |
| name | text | NOT NULL | — |
| sort_order | integer | NOT NULL | 0 |

### Constraints

- `exam_topics_chapter_id_fkey`: FOREIGN KEY (chapter_id) REFERENCES exam_chapters(id) ON DELETE CASCADE
- `exam_topics_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX exam_topics_chapter_idx ON public.exam_topics USING btree (chapter_id)
- CREATE UNIQUE INDEX exam_topics_pkey ON public.exam_topics USING btree (id)

### Triggers

- none

### Policies

- `Exam topics are public` (SELECT, roles={public}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- user_exam_selection.current_topic_id → exam_topics
- pyq_questions.topic_id → exam_topics
- pyq_clusters.topic_id → exam_topics
- pyq_concept_weights.topic_id → exam_topics
- pyq_yearly_stats.topic_id → exam_topics
## exam_vacancies

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| exam_id | uuid | NOT NULL | — |
| year | integer | NOT NULL | — |
| category | text | NOT NULL | — |
| post_name | text | NULL | — |
| vacancy_count | integer | NOT NULL | 0 |
| salary_min | numeric | NULL | — |
| salary_max | numeric | NULL | — |
| notes | text | NULL | — |
| source | text | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `exam_vacancies_exam_id_fkey`: FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
- `exam_vacancies_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX exam_vacancies_pkey ON public.exam_vacancies USING btree (id)
- CREATE INDEX idx_exam_vacancies_exam_year ON public.exam_vacancies USING btree (exam_id, year DESC)

### Triggers

- `trg_exam_vacancies_updated`: CREATE TRIGGER trg_exam_vacancies_updated BEFORE UPDATE ON public.exam_vacancies FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()

### Policies

- `Admins manage vacancies` (ALL, roles={public}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `Anyone can view vacancies` (SELECT, roles={public}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## exams

- RLS: ENABLED | Rows (live est.): 52

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| category_id | uuid | NOT NULL | — |
| slug | text | NOT NULL | — |
| name | text | NOT NULL | — |
| short_name | text | NULL | — |
| authority | text | NULL | — |
| official_url | text | NULL | — |
| overview | jsonb | NOT NULL | '{}'::jsonb |
| eligibility | jsonb | NOT NULL | '{}'::jsonb |
| pattern | jsonb | NOT NULL | '{}'::jsonb |
| strategy | jsonb | NOT NULL | '{}'::jsonb |
| tags | text[] | NOT NULL | '{}'::text[] |
| featured | boolean | NOT NULL | false |
| sort_order | integer | NOT NULL | 0 |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |
| source | text | NOT NULL | 'official'::text |
| created_by | uuid | NULL | — |

### Constraints

- `exams_source_check`: CHECK ((source = ANY (ARRAY['official'::text, 'custom'::text])))
- `exams_category_id_fkey`: FOREIGN KEY (category_id) REFERENCES exam_categories(id) ON DELETE CASCADE
- `exams_created_by_fkey`: FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL
- `exams_pkey`: PRIMARY KEY (id)
- `exams_slug_key`: UNIQUE (slug)

### Indexes

- CREATE INDEX exams_category_idx ON public.exams USING btree (category_id)
- CREATE UNIQUE INDEX exams_pkey ON public.exams USING btree (id)
- CREATE UNIQUE INDEX exams_slug_key ON public.exams USING btree (slug)

### Triggers

- `exams_touch_updated_at`: CREATE TRIGGER exams_touch_updated_at BEFORE UPDATE ON public.exams FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `Official exams are public` (SELECT, roles={public}) USING ((source = 'official'::text))
- `Users create custom exams` (INSERT, roles={authenticated}) WITH CHECK (((source = 'custom'::text) AND (created_by = auth.uid())))
- `Users delete own custom exams` (DELETE, roles={authenticated}) USING (((source = 'custom'::text) AND (created_by = auth.uid())))
- `Users read own custom exams` (SELECT, roles={authenticated}) USING (((source = 'custom'::text) AND (created_by = auth.uid())))
- `Users update own custom exams` (UPDATE, roles={authenticated}) USING (((source = 'custom'::text) AND (created_by = auth.uid()))) WITH CHECK (((source = 'custom'::text) AND (created_by = auth.uid())))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- exam_subjects.exam_id → exams
- user_exam_selection.exam_id → exams
- pyq_papers.exam_id → exams
- pyq_questions.exam_id → exams
- pyq_practice_sessions.exam_id → exams
- exam_notifications.exam_id → exams
- pyq_clusters.exam_id → exams
- pyq_concept_weights.exam_id → exams
- pyq_yearly_stats.exam_id → exams
- exam_intelligence.exam_id → exams
- exam_knowledge_graph.exam_id → exams
- exam_embeddings.exam_id → exams
- exam_architect_runs.exam_id → exams
- exam_cutoffs.exam_id → exams
- exam_vacancies.exam_id → exams
- exam_eligibility_rules.exam_id → exams
- exam_roadmap_milestones.exam_id → exams
- exam_bookmarks.exam_id → exams
- user_exam_secondary.exam_id → exams
- user_exam_history.exam_id → exams
- user_exam_history.previous_id → exams
## flashcards

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| subject_id | uuid | NULL | — |
| chapter_id | uuid | NULL | — |
| front | text | NOT NULL | — |
| back | text | NOT NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `flashcards_chapter_id_fkey`: FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE
- `flashcards_subject_id_fkey`: FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
- `flashcards_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX flashcards_pkey ON public.flashcards USING btree (id)
- CREATE INDEX idx_flashcards_chapter ON public.flashcards USING btree (chapter_id)
- CREATE INDEX idx_flashcards_subject ON public.flashcards USING btree (subject_id)

### Triggers

- none

### Policies

- `flashcards_admin_write` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `flashcards_public_read` (SELECT, roles={anon,authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- smart_flashcard_reviews.flashcard_id → flashcards
## leaderboard_snapshots

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| scope | text | NOT NULL | — |
| scope_value | text | NULL | — |
| period | text | NOT NULL | — |
| season | text | NULL | — |
| snapshot_at | timestamp with time zone | NOT NULL | now() |
| rows | jsonb | NOT NULL | '[]'::jsonb |
| meta | jsonb | NOT NULL | '{}'::jsonb |

### Constraints

- `leaderboard_snapshots_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX leaderboard_snap_scope_idx ON public.leaderboard_snapshots USING btree (scope, period, season, snapshot_at DESC)
- CREATE UNIQUE INDEX leaderboard_snapshots_pkey ON public.leaderboard_snapshots USING btree (id)

### Triggers

- none

### Policies

- `leaderboard read` (SELECT, roles={authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## learner_stats

- RLS: ENABLED | Rows (live est.): 2

### Columns

| column | type | nullable | default |
|---|---|---|---|
| user_id | uuid | NOT NULL | — |
| weak_topics | jsonb | NOT NULL | '[]'::jsonb |
| strong_topics | jsonb | NOT NULL | '[]'::jsonb |
| subject_mastery | jsonb | NOT NULL | '{}'::jsonb |
| revision_health | numeric | NULL | — |
| study_consistency | numeric | NULL | — |
| preferred_time_of_day | text | NULL | — |
| preferred_learning_style | text | NULL | — |
| learning_momentum | numeric | NULL | — |
| recommended_next_topic | text | NULL | — |
| ai_confidence_score | numeric | NULL | — |
| events_seen | integer | NOT NULL | 0 |
| last_event_at | timestamp with time zone | NULL | — |
| last_computed_at | timestamp with time zone | NOT NULL | now() |
| version | integer | NOT NULL | 1 |
| updated_at | timestamp with time zone | NOT NULL | now() |
| created_at | timestamp with time zone | NOT NULL | now() |
| attention_span | numeric | NULL | — |
| learning_velocity | numeric | NULL | — |
| knowledge_retention | numeric | NULL | — |
| motivation_level | numeric | NULL | — |
| burnout_risk | numeric | NULL | — |
| exam_readiness | numeric | NULL | — |
| recommendation_confidence | numeric | NULL | — |
| quiz_performance_trend | jsonb | NOT NULL | '[]'::jsonb |
| confidence_trend | jsonb | NOT NULL | '[]'::jsonb |
| productivity_trend | jsonb | NOT NULL | '[]'::jsonb |
| trends | jsonb | NOT NULL | '{}'::jsonb |
| recommendations | jsonb | NOT NULL | '{}'::jsonb |

### Constraints

- `learner_stats_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `learner_stats_pkey`: PRIMARY KEY (user_id)

### Indexes

- CREATE UNIQUE INDEX learner_stats_pkey ON public.learner_stats USING btree (user_id)

### Triggers

- `trg_learner_stats_updated_at`: CREATE TRIGGER trg_learner_stats_updated_at BEFORE UPDATE ON public.learner_stats FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `own learner stats select` (SELECT, roles={public}) USING ((auth.uid() = user_id))
- `own learner stats update` (UPDATE, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))
- `own learner stats upsert` (INSERT, roles={public}) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## learning_assets

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| asset_type | text | NOT NULL | — |
| title | text | NOT NULL | — |
| summary | text | NULL | — |
| exam | text | NULL | — |
| subject | text | NULL | — |
| chapter | text | NULL | — |
| topic | text | NULL | — |
| difficulty | text | NULL | — |
| language | text | NULL | 'en'::text |
| tags | text[] | NOT NULL | '{}'::text[] |
| source | text | NOT NULL | 'ai'::text |
| version | integer | NOT NULL | 1 |
| quality_score | numeric | NOT NULL | 0 |
| usage_count | integer | NOT NULL | 0 |
| bookmark_count | integer | NOT NULL | 0 |
| linked_asset_ids | uuid[] | NOT NULL | '{}'::uuid[] |
| route_to | text | NULL | — |
| metadata | jsonb | NOT NULL | '{}'::jsonb |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `learning_assets_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `learning_assets_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX learning_assets_pkey ON public.learning_assets USING btree (id)
- CREATE INDEX learning_assets_topic_idx ON public.learning_assets USING btree (user_id, topic)
- CREATE INDEX learning_assets_type_idx ON public.learning_assets USING btree (user_id, asset_type)
- CREATE INDEX learning_assets_user_updated_idx ON public.learning_assets USING btree (user_id, updated_at DESC)

### Triggers

- `learning_assets_touch`: CREATE TRIGGER learning_assets_touch BEFORE UPDATE ON public.learning_assets FOR EACH ROW EXECUTE FUNCTION tg_learning_assets_touch()

### Policies

- `Users manage their own learning assets` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## learning_classification_queue

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| event_id | uuid | NOT NULL | — |
| attempt_id | uuid | NULL | — |
| status | text | NOT NULL | 'queued'::text |
| attempts | integer | NOT NULL | 0 |
| last_error | text | NULL | — |
| queued_at | timestamp with time zone | NOT NULL | now() |
| processed_at | timestamp with time zone | NULL | — |

### Constraints

- `learning_classification_queue_event_id_fkey`: FOREIGN KEY (event_id) REFERENCES learning_events(id) ON DELETE CASCADE
- `learning_classification_queue_pkey`: PRIMARY KEY (id)
- `learning_classification_queue_event_id_key`: UNIQUE (event_id)

### Indexes

- CREATE INDEX lcq_status_idx ON public.learning_classification_queue USING btree (status, queued_at)
- CREATE UNIQUE INDEX learning_classification_queue_event_id_key ON public.learning_classification_queue USING btree (event_id)
- CREATE UNIQUE INDEX learning_classification_queue_pkey ON public.learning_classification_queue USING btree (id)

### Triggers

- none

### Policies

- `own queue` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## learning_classifications

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| event_id | uuid | NOT NULL | — |
| user_id | uuid | NOT NULL | — |
| primary_reason | text | NOT NULL | — |
| secondary_reasons | text[] | NULL | '{}'::text[] |
| confidence_score | numeric | NULL | — |
| ai_explanation | text | NULL | — |
| model | text | NULL | — |
| classified_at | timestamp with time zone | NOT NULL | now() |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `learning_classifications_event_id_fkey`: FOREIGN KEY (event_id) REFERENCES learning_events(id) ON DELETE CASCADE
- `learning_classifications_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX learning_classifications_event_idx ON public.learning_classifications USING btree (event_id)
- CREATE UNIQUE INDEX learning_classifications_pkey ON public.learning_classifications USING btree (id)
- CREATE INDEX learning_classifications_user_idx ON public.learning_classifications USING btree (user_id, classified_at DESC)

### Triggers

- none

### Policies

- `own classifications` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## learning_edges

- RLS: ENABLED | Rows (live est.): 4

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| source_id | uuid | NOT NULL | — |
| target_id | uuid | NOT NULL | — |
| relation_type | text | NOT NULL | — |
| metadata | jsonb | NOT NULL | '{}'::jsonb |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `learning_edges_no_self`: CHECK ((source_id <> target_id))
- `learning_edges_relation_type_check`: CHECK ((relation_type = ANY (ARRAY['generated_from'::text, 'references'::text, 'tests'::text, 'explains'::text, 'summarizes'::text, 'derived_from'::text, 'related_to'::text, 'appears_in'::text])))
- `learning_edges_source_id_fkey`: FOREIGN KEY (source_id) REFERENCES learning_objects(id) ON DELETE CASCADE
- `learning_edges_target_id_fkey`: FOREIGN KEY (target_id) REFERENCES learning_objects(id) ON DELETE CASCADE
- `learning_edges_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `learning_edges_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX learning_edges_pkey ON public.learning_edges USING btree (id)
- CREATE INDEX learning_edges_source_idx ON public.learning_edges USING btree (user_id, source_id, relation_type)
- CREATE INDEX learning_edges_target_idx ON public.learning_edges USING btree (user_id, target_id, relation_type)
- CREATE UNIQUE INDEX learning_edges_unique_triple ON public.learning_edges USING btree (user_id, source_id, target_id, relation_type)

### Triggers

- none

### Policies

- `own learning_edges — delete` (DELETE, roles={authenticated}) USING ((auth.uid() = user_id))
- `own learning_edges — insert` (INSERT, roles={authenticated}) WITH CHECK ((auth.uid() = user_id))
- `own learning_edges — select` (SELECT, roles={authenticated}) USING ((auth.uid() = user_id))
- `own learning_edges — update` (UPDATE, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## learning_events

- RLS: ENABLED | Rows (live est.): 137

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| event_type | text | NOT NULL | — |
| source | text | NULL | — |
| subject | text | NULL | — |
| topic | text | NULL | — |
| score | numeric | NULL | — |
| duration_seconds | integer | NULL | — |
| metadata | jsonb | NOT NULL | '{}'::jsonb |
| occurred_at | timestamp with time zone | NOT NULL | now() |
| created_at | timestamp with time zone | NOT NULL | now() |
| session_id | uuid | NULL | — |
| subtopic | text | NULL | — |
| difficulty | text | NULL | — |
| accuracy | numeric | NULL | — |
| confidence | numeric | NULL | — |
| completion_percentage | numeric | NULL | — |
| device_type | text | NULL | — |
| chapter | text | NULL | — |
| concept_id | uuid | NULL | — |
| concept_name | text | NULL | — |
| attempt_id | uuid | NULL | — |
| question_id | uuid | NULL | — |
| outcome | text | NULL | — |
| exam | text | NULL | — |
| exam_year | integer | NULL | — |
| mock_name | text | NULL | — |
| question_type | text | NULL | — |
| question_source | text | NULL | — |
| dedupe_key | text | NULL | — |

### Constraints

- `learning_events_session_id_fkey`: FOREIGN KEY (session_id) REFERENCES learning_sessions(id) ON DELETE SET NULL
- `learning_events_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `learning_events_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX learning_events_attempt_idx ON public.learning_events USING btree (attempt_id)
- CREATE UNIQUE INDEX learning_events_pkey ON public.learning_events USING btree (id)
- CREATE INDEX learning_events_session_idx ON public.learning_events USING btree (session_id) WHERE (session_id IS NOT NULL)
- CREATE UNIQUE INDEX learning_events_user_dedupe_uidx ON public.learning_events USING btree (user_id, dedupe_key) WHERE (dedupe_key IS NOT NULL)
- CREATE INDEX learning_events_user_occurred_idx ON public.learning_events USING btree (user_id, occurred_at DESC)
- CREATE INDEX learning_events_user_outcome_idx ON public.learning_events USING btree (user_id, outcome)
- CREATE INDEX learning_events_user_subject_idx ON public.learning_events USING btree (user_id, subject)
- CREATE INDEX learning_events_user_time_idx ON public.learning_events USING btree (user_id, occurred_at DESC)
- CREATE INDEX learning_events_user_topic_idx ON public.learning_events USING btree (user_id, subject, topic)
- CREATE INDEX learning_events_user_type_idx ON public.learning_events USING btree (user_id, event_type)

### Triggers

- `trg_on_learning_event`: CREATE TRIGGER trg_on_learning_event AFTER INSERT ON public.learning_events FOR EACH ROW EXECUTE FUNCTION on_learning_event()

### Policies

- `own learning events delete` (DELETE, roles={public}) USING ((auth.uid() = user_id))
- `own learning events insert` (INSERT, roles={public}) WITH CHECK ((auth.uid() = user_id))
- `own learning events select` (SELECT, roles={public}) USING ((auth.uid() = user_id))
- `own learning events update` (UPDATE, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- learning_classifications.event_id → learning_events
- learning_insights.source_event_id → learning_events
- learning_classification_queue.event_id → learning_events
## learning_insights

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| kind | text | NOT NULL | — |
| title | text | NOT NULL | — |
| body | text | NULL | — |
| metric | jsonb | NOT NULL | '{}'::jsonb |
| source_event_id | uuid | NULL | — |
| dismissed_at | timestamp with time zone | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `learning_insights_source_event_id_fkey`: FOREIGN KEY (source_event_id) REFERENCES learning_events(id) ON DELETE SET NULL
- `learning_insights_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX learning_insights_pkey ON public.learning_insights USING btree (id)
- CREATE INDEX learning_insights_user_created_idx ON public.learning_insights USING btree (user_id, created_at DESC)

### Triggers

- none

### Policies

- `own insights` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## learning_objects

- RLS: ENABLED | Rows (live est.): 7

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| kind | text | NOT NULL | — |
| external_id | text | NULL | — |
| title | text | NOT NULL | — |
| subject | text | NULL | — |
| chapter | text | NULL | — |
| metadata | jsonb | NOT NULL | '{}'::jsonb |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `learning_objects_kind_check`: CHECK ((kind = ANY (ARRAY['note'::text, 'flashcard'::text, 'flashcard_deck'::text, 'quiz'::text, 'quiz_question'::text, 'quiz_attempt'::text, 'mindmap'::text, 'mindmap_node'::text, 'pdf'::text, 'pdf_section'::text, 'pdf_highlight'::text, 'formula'::text, 'definition'::text, 'example'::text, 'pyq'::text, 'raman_conversation'::text, 'weak_topic'::text, 'concept'::text, 'chapter'::text])))
- `learning_objects_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `learning_objects_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX learning_objects_pkey ON public.learning_objects USING btree (id)
- CREATE INDEX learning_objects_user_chapter_idx ON public.learning_objects USING btree (user_id, chapter)
- CREATE UNIQUE INDEX learning_objects_user_kind_external_key ON public.learning_objects USING btree (user_id, kind, external_id) WHERE (external_id IS NOT NULL)
- CREATE INDEX learning_objects_user_kind_idx ON public.learning_objects USING btree (user_id, kind)
- CREATE INDEX learning_objects_user_subject_idx ON public.learning_objects USING btree (user_id, subject)

### Triggers

- `learning_objects_set_updated_at`: CREATE TRIGGER learning_objects_set_updated_at BEFORE UPDATE ON public.learning_objects FOR EACH ROW EXECUTE FUNCTION set_updated_at()

### Policies

- `own learning_objects — delete` (DELETE, roles={authenticated}) USING ((auth.uid() = user_id))
- `own learning_objects — insert` (INSERT, roles={authenticated}) WITH CHECK ((auth.uid() = user_id))
- `own learning_objects — select` (SELECT, roles={authenticated}) USING ((auth.uid() = user_id))
- `own learning_objects — update` (UPDATE, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- learning_edges.source_id → learning_objects
- learning_edges.target_id → learning_objects
- concept_memory.concept_id → learning_objects
## learning_sessions

- RLS: ENABLED | Rows (live est.): 54

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| started_at | timestamp with time zone | NOT NULL | now() |
| ended_at | timestamp with time zone | NULL | — |
| duration_seconds | integer | NULL | — |
| event_count | integer | NOT NULL | 0 |
| productivity_score | numeric | NULL | — |
| focus_score | numeric | NULL | — |
| interruption_count | integer | NOT NULL | 0 |
| completion_rate | numeric | NULL | — |
| subjects | jsonb | NOT NULL | '[]'::jsonb |
| device_type | text | NULL | — |
| metadata | jsonb | NOT NULL | '{}'::jsonb |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `learning_sessions_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `learning_sessions_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX learning_sessions_pkey ON public.learning_sessions USING btree (id)
- CREATE INDEX learning_sessions_user_time_idx ON public.learning_sessions USING btree (user_id, started_at DESC)

### Triggers

- `trg_learning_sessions_updated_at`: CREATE TRIGGER trg_learning_sessions_updated_at BEFORE UPDATE ON public.learning_sessions FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `own sessions delete` (DELETE, roles={public}) USING ((auth.uid() = user_id))
- `own sessions insert` (INSERT, roles={public}) WITH CHECK ((auth.uid() = user_id))
- `own sessions select` (SELECT, roles={public}) USING ((auth.uid() = user_id))
- `own sessions update` (UPDATE, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- learning_events.session_id → learning_sessions
## mistakes

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| quiz_id | uuid | NULL | — |
| question_id | uuid | NULL | — |
| question_text | text | NOT NULL | — |
| correct_answer | text | NULL | — |
| user_answer | text | NULL | — |
| subject | text | NULL | — |
| chapter | text | NULL | — |
| concept_id | uuid | NULL | — |
| mistake_type | text | NOT NULL | 'unknown'::text |
| difficulty | integer | NOT NULL | 3 |
| frequency | integer | NOT NULL | 1 |
| last_seen_at | timestamp with time zone | NOT NULL | now() |
| next_review_at | timestamp with time zone | NOT NULL | (now() + '1 day'::interval) |
| mastery | numeric | NOT NULL | 0 |
| explanation | text | NULL | — |
| resolved_at | timestamp with time zone | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `mistakes_concept_id_fkey`: FOREIGN KEY (concept_id) REFERENCES concepts(id) ON DELETE SET NULL
- `mistakes_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `mistakes_pkey`: PRIMARY KEY (id)
- `mistakes_user_id_question_id_key`: UNIQUE (user_id, question_id)

### Indexes

- CREATE UNIQUE INDEX mistakes_pkey ON public.mistakes USING btree (id)
- CREATE UNIQUE INDEX mistakes_user_id_question_id_key ON public.mistakes USING btree (user_id, question_id)
- CREATE INDEX mistakes_user_next_review_idx ON public.mistakes USING btree (user_id, next_review_at)
- CREATE INDEX mistakes_user_subject_idx ON public.mistakes USING btree (user_id, subject)

### Triggers

- `mistakes_touch`: CREATE TRIGGER mistakes_touch BEFORE UPDATE ON public.mistakes FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `own mistakes` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## mock_blueprint_versions

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| blueprint_id | uuid | NOT NULL | — |
| user_id | uuid | NOT NULL | — |
| version | integer | NOT NULL | — |
| status | mock_blueprint_status | NOT NULL | — |
| schema | jsonb | NOT NULL | — |
| metadata | jsonb | NOT NULL | '{}'::jsonb |
| raman_insights | jsonb | NOT NULL | '[]'::jsonb |
| validation_score | numeric(5,2) | NULL | — |
| ai_confidence | numeric(5,2) | NULL | — |
| change_summary | text | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `mock_blueprint_versions_blueprint_id_fkey`: FOREIGN KEY (blueprint_id) REFERENCES mock_blueprints(id) ON DELETE CASCADE
- `mock_blueprint_versions_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `mock_blueprint_versions_pkey`: PRIMARY KEY (id)
- `mock_blueprint_versions_blueprint_id_version_key`: UNIQUE (blueprint_id, version)

### Indexes

- CREATE INDEX idx_bp_versions_blueprint ON public.mock_blueprint_versions USING btree (blueprint_id, version DESC)
- CREATE UNIQUE INDEX mock_blueprint_versions_blueprint_id_version_key ON public.mock_blueprint_versions USING btree (blueprint_id, version)
- CREATE UNIQUE INDEX mock_blueprint_versions_pkey ON public.mock_blueprint_versions USING btree (id)

### Triggers

- none

### Policies

- `Users delete own blueprint versions` (DELETE, roles={public}) USING ((auth.uid() = user_id))
- `Users insert own blueprint versions` (INSERT, roles={public}) WITH CHECK ((auth.uid() = user_id))
- `Users read own blueprint versions` (SELECT, roles={public}) USING ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## mock_blueprints

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| exam_id | text | NOT NULL | — |
| name | text | NOT NULL | 'Untitled Blueprint'::text |
| goal | text | NULL | — |
| status | mock_blueprint_status | NOT NULL | 'draft'::mock_blueprint_status |
| version | integer | NOT NULL | 1 |
| generation_seed | bigint | NULL | — |
| ai_confidence | numeric(5,2) | NULL | — |
| validation_score | numeric(5,2) | NULL | — |
| raman_insights | jsonb | NOT NULL | '[]'::jsonb |
| schema | jsonb | NOT NULL | '{}'::jsonb |
| metadata | jsonb | NOT NULL | '{}'::jsonb |
| parent_blueprint_id | uuid | NULL | — |
| generated_mock_id | uuid | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `mock_blueprints_parent_blueprint_id_fkey`: FOREIGN KEY (parent_blueprint_id) REFERENCES mock_blueprints(id) ON DELETE SET NULL
- `mock_blueprints_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `mock_blueprints_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX idx_mock_blueprints_exam ON public.mock_blueprints USING btree (user_id, exam_id)
- CREATE INDEX idx_mock_blueprints_status ON public.mock_blueprints USING btree (user_id, status)
- CREATE INDEX idx_mock_blueprints_user ON public.mock_blueprints USING btree (user_id, updated_at DESC)
- CREATE UNIQUE INDEX mock_blueprints_pkey ON public.mock_blueprints USING btree (id)

### Triggers

- `trg_mock_blueprints_snapshot`: CREATE TRIGGER trg_mock_blueprints_snapshot AFTER UPDATE ON public.mock_blueprints FOR EACH ROW EXECUTE FUNCTION snapshot_mock_blueprint_version()
- `trg_mock_blueprints_updated_at`: CREATE TRIGGER trg_mock_blueprints_updated_at BEFORE UPDATE ON public.mock_blueprints FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()

### Policies

- `Users manage own blueprints` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- mock_blueprints.parent_blueprint_id → mock_blueprints
- mock_blueprint_versions.blueprint_id → mock_blueprints
## notification_ingestion_runs

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| source_id | uuid | NULL | — |
| source_slug | text | NOT NULL | — |
| started_at | timestamp with time zone | NOT NULL | now() |
| finished_at | timestamp with time zone | NULL | — |
| status | text | NOT NULL | 'running'::text |
| items_seen | integer | NOT NULL | 0 |
| items_new | integer | NOT NULL | 0 |
| items_updated | integer | NOT NULL | 0 |
| error | text | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `notification_ingestion_runs_source_id_fkey`: FOREIGN KEY (source_id) REFERENCES notification_ingestion_sources(id) ON DELETE CASCADE
- `notification_ingestion_runs_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX idx_ingestion_runs_source_started ON public.notification_ingestion_runs USING btree (source_slug, started_at DESC)
- CREATE UNIQUE INDEX notification_ingestion_runs_pkey ON public.notification_ingestion_runs USING btree (id)

### Triggers

- none

### Policies

- `admins read ingestion runs` (SELECT, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## notification_ingestion_sources

- RLS: ENABLED | Rows (live est.): 3

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| slug | text | NOT NULL | — |
| display_name | text | NOT NULL | — |
| adapter | text | NOT NULL | — |
| base_url | text | NULL | — |
| category | text | NULL | — |
| enabled | boolean | NOT NULL | true |
| schedule_cron | text | NULL | — |
| config | jsonb | NOT NULL | '{}'::jsonb |
| last_run_at | timestamp with time zone | NULL | — |
| last_success_at | timestamp with time zone | NULL | — |
| last_error | text | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `notification_ingestion_sources_pkey`: PRIMARY KEY (id)
- `notification_ingestion_sources_slug_key`: UNIQUE (slug)

### Indexes

- CREATE UNIQUE INDEX notification_ingestion_sources_pkey ON public.notification_ingestion_sources USING btree (id)
- CREATE UNIQUE INDEX notification_ingestion_sources_slug_key ON public.notification_ingestion_sources USING btree (slug)

### Triggers

- `notification_ingestion_sources_updated_at`: CREATE TRIGGER notification_ingestion_sources_updated_at BEFORE UPDATE ON public.notification_ingestion_sources FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `admins manage ingestion sources` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- notification_ingestion_runs.source_id → notification_ingestion_sources
## notification_preferences

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| user_id | uuid | NOT NULL | — |
| daily_mission | boolean | NOT NULL | true |
| revision_reminders | boolean | NOT NULL | true |
| exam_deadlines | boolean | NOT NULL | true |
| weekly_review | boolean | NOT NULL | true |
| streak_reminders | boolean | NOT NULL | true |
| quiet_hours_start | smallint | NOT NULL | 22 |
| quiet_hours_end | smallint | NOT NULL | 7 |
| channel_email | boolean | NOT NULL | true |
| channel_push | boolean | NOT NULL | true |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `notification_preferences_quiet_hours_end_check`: CHECK (((quiet_hours_end >= 0) AND (quiet_hours_end <= 23)))
- `notification_preferences_quiet_hours_start_check`: CHECK (((quiet_hours_start >= 0) AND (quiet_hours_start <= 23)))
- `notification_preferences_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `notification_preferences_pkey`: PRIMARY KEY (user_id)

### Indexes

- CREATE UNIQUE INDEX notification_preferences_pkey ON public.notification_preferences USING btree (user_id)

### Triggers

- `notification_preferences_touch`: CREATE TRIGGER notification_preferences_touch BEFORE UPDATE ON public.notification_preferences FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `Users manage their own notification preferences` (ALL, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## nova_goals

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| goal_date | date | NOT NULL | ((now() AT TIME ZONE 'utc'::text))::date |
| title | text | NOT NULL | — |
| description | text | NULL | — |
| target | integer | NOT NULL | 1 |
| progress | integer | NOT NULL | 0 |
| completed | boolean | NOT NULL | false |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `nova_goals_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `nova_goals_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX nova_goals_pkey ON public.nova_goals USING btree (id)
- CREATE INDEX nova_goals_user_date_idx ON public.nova_goals USING btree (user_id, goal_date DESC)

### Triggers

- `nova_goals_touch`: CREATE TRIGGER nova_goals_touch BEFORE UPDATE ON public.nova_goals FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `own nova goals` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## nova_messages

- RLS: ENABLED | Rows (live est.): 22

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| session_id | uuid | NOT NULL | — |
| user_id | uuid | NOT NULL | — |
| role | text | NOT NULL | — |
| content | text | NOT NULL | — |
| metadata | jsonb | NOT NULL | '{}'::jsonb |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `nova_messages_role_check`: CHECK ((role = ANY (ARRAY['user'::text, 'assistant'::text, 'system'::text])))
- `nova_messages_session_id_fkey`: FOREIGN KEY (session_id) REFERENCES nova_sessions(id) ON DELETE CASCADE
- `nova_messages_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `nova_messages_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX nova_messages_pkey ON public.nova_messages USING btree (id)
- CREATE INDEX nova_messages_session_idx ON public.nova_messages USING btree (session_id, created_at)

### Triggers

- none

### Policies

- `own nova messages` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## nova_recommendations

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| kind | text | NOT NULL | — |
| title | text | NOT NULL | — |
| description | text | NULL | — |
| link | text | NULL | — |
| subject_id | uuid | NULL | — |
| chapter_id | uuid | NULL | — |
| quiz_id | uuid | NULL | — |
| score | numeric | NULL | — |
| priority | integer | NOT NULL | 0 |
| dismissed | boolean | NOT NULL | false |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `nova_recommendations_kind_check`: CHECK ((kind = ANY (ARRAY['next_lesson'::text, 'next_quiz'::text, 'weak_topic'::text, 'motivation'::text])))
- `nova_recommendations_chapter_id_fkey`: FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE SET NULL
- `nova_recommendations_quiz_id_fkey`: FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE SET NULL
- `nova_recommendations_subject_id_fkey`: FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL
- `nova_recommendations_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `nova_recommendations_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX idx_nova_recs_chapter ON public.nova_recommendations USING btree (chapter_id)
- CREATE INDEX idx_nova_recs_subject ON public.nova_recommendations USING btree (subject_id)
- CREATE UNIQUE INDEX nova_recommendations_pkey ON public.nova_recommendations USING btree (id)
- CREATE INDEX nova_recs_user_idx ON public.nova_recommendations USING btree (user_id, kind, priority DESC)

### Triggers

- `nova_recs_touch`: CREATE TRIGGER nova_recs_touch BEFORE UPDATE ON public.nova_recommendations FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `own nova recs` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## nova_sessions

- RLS: ENABLED | Rows (live est.): 2

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| title | text | NOT NULL | 'Chat with Nova'::text |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `nova_sessions_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `nova_sessions_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX idx_nova_sessions_user ON public.nova_sessions USING btree (user_id, created_at DESC)
- CREATE UNIQUE INDEX nova_sessions_pkey ON public.nova_sessions USING btree (id)

### Triggers

- `nova_sessions_touch`: CREATE TRIGGER nova_sessions_touch BEFORE UPDATE ON public.nova_sessions FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `own nova sessions` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- nova_messages.session_id → nova_sessions
## pdf_chunks

- RLS: ENABLED | Rows (live est.): 15

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| document_id | uuid | NOT NULL | — |
| user_id | uuid | NOT NULL | — |
| section_id | uuid | NULL | — |
| chunk_index | integer | NOT NULL | — |
| page | integer | NOT NULL | — |
| page_end | integer | NULL | — |
| chapter_title | text | NULL | — |
| heading | text | NULL | — |
| kind | text | NOT NULL | 'paragraph'::text |
| text | text | NOT NULL | — |
| tokens | integer | NULL | — |
| embedding | vector(1536) | NULL | — |
| embedding_model | text | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `pdf_chunks_document_id_fkey`: FOREIGN KEY (document_id) REFERENCES pdf_documents(id) ON DELETE CASCADE
- `pdf_chunks_section_id_fkey`: FOREIGN KEY (section_id) REFERENCES pdf_sections(id) ON DELETE SET NULL
- `pdf_chunks_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `pdf_chunks_pkey`: PRIMARY KEY (id)
- `pdf_chunks_document_id_chunk_index_key`: UNIQUE (document_id, chunk_index)

### Indexes

- CREATE INDEX pdf_chunks_doc_idx ON public.pdf_chunks USING btree (document_id, chunk_index)
- CREATE UNIQUE INDEX pdf_chunks_document_id_chunk_index_key ON public.pdf_chunks USING btree (document_id, chunk_index)
- CREATE INDEX pdf_chunks_embedding_hnsw ON public.pdf_chunks USING hnsw (embedding vector_cosine_ops)
- CREATE INDEX pdf_chunks_kind_idx ON public.pdf_chunks USING btree (document_id, kind)
- CREATE UNIQUE INDEX pdf_chunks_pkey ON public.pdf_chunks USING btree (id)
- CREATE INDEX pdf_chunks_user_idx ON public.pdf_chunks USING btree (user_id)

### Triggers

- none

### Policies

- `Users manage their own pdf chunks` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## pdf_documents

- RLS: ENABLED | Rows (live est.): 1

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| storage_path | text | NOT NULL | — |
| file_name | text | NOT NULL | — |
| file_size | bigint | NULL | — |
| title | text | NULL | — |
| subject | text | NULL | — |
| author | text | NULL | — |
| page_count | integer | NULL | — |
| metadata | jsonb | NOT NULL | '{}'::jsonb |
| extraction_status | text | NOT NULL | 'pending'::text |
| extraction_source | text | NOT NULL | 'client'::text |
| extracted_at | timestamp with time zone | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |
| indexed_at | timestamp with time zone | NULL | — |
| chunk_count | integer | NOT NULL | 0 |

### Constraints

- `pdf_documents_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `pdf_documents_pkey`: PRIMARY KEY (id)
- `pdf_documents_user_id_storage_path_key`: UNIQUE (user_id, storage_path)

### Indexes

- CREATE UNIQUE INDEX pdf_documents_pkey ON public.pdf_documents USING btree (id)
- CREATE UNIQUE INDEX pdf_documents_user_id_storage_path_key ON public.pdf_documents USING btree (user_id, storage_path)
- CREATE INDEX pdf_documents_user_idx ON public.pdf_documents USING btree (user_id)

### Triggers

- `pdf_documents_touch`: CREATE TRIGGER pdf_documents_touch BEFORE UPDATE ON public.pdf_documents FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `Users manage their own pdf documents` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- pdf_sections.document_id → pdf_documents
- pdf_reading_progress.document_id → pdf_documents
- pdf_selection_marks.document_id → pdf_documents
- pdf_chunks.document_id → pdf_documents
- pdf_search_history.document_id → pdf_documents
- document_questions.document_id → pdf_documents
- document_knowledge.document_id → pdf_documents
- document_concepts.document_id → pdf_documents
## pdf_reading_progress

- RLS: ENABLED | Rows (live est.): 1

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| document_id | uuid | NOT NULL | — |
| current_page | integer | NOT NULL | 1 |
| current_section_id | uuid | NULL | — |
| recent_pages | integer[] | NOT NULL | '{}'::integer[] |
| seconds_read | integer | NOT NULL | 0 |
| last_read_at | timestamp with time zone | NOT NULL | now() |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `pdf_reading_progress_current_section_id_fkey`: FOREIGN KEY (current_section_id) REFERENCES pdf_sections(id) ON DELETE SET NULL
- `pdf_reading_progress_document_id_fkey`: FOREIGN KEY (document_id) REFERENCES pdf_documents(id) ON DELETE CASCADE
- `pdf_reading_progress_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `pdf_reading_progress_pkey`: PRIMARY KEY (id)
- `pdf_reading_progress_user_id_document_id_key`: UNIQUE (user_id, document_id)

### Indexes

- CREATE UNIQUE INDEX pdf_reading_progress_pkey ON public.pdf_reading_progress USING btree (id)
- CREATE UNIQUE INDEX pdf_reading_progress_user_id_document_id_key ON public.pdf_reading_progress USING btree (user_id, document_id)

### Triggers

- `pdf_reading_progress_touch`: CREATE TRIGGER pdf_reading_progress_touch BEFORE UPDATE ON public.pdf_reading_progress FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `Users manage their own pdf reading progress` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## pdf_search_history

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| document_id | uuid | NULL | — |
| query | text | NOT NULL | — |
| result_count | integer | NULL | — |
| filters | jsonb | NOT NULL | '{}'::jsonb |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `pdf_search_history_document_id_fkey`: FOREIGN KEY (document_id) REFERENCES pdf_documents(id) ON DELETE CASCADE
- `pdf_search_history_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `pdf_search_history_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX pdf_search_history_pkey ON public.pdf_search_history USING btree (id)
- CREATE INDEX pdf_search_history_user_idx ON public.pdf_search_history USING btree (user_id, document_id, created_at DESC)

### Triggers

- none

### Policies

- `Users manage their own pdf search history` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## pdf_sections

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| document_id | uuid | NOT NULL | — |
| user_id | uuid | NOT NULL | — |
| parent_id | uuid | NULL | — |
| level | integer | NOT NULL | 1 |
| sort_order | integer | NOT NULL | 0 |
| title | text | NOT NULL | — |
| page_start | integer | NULL | — |
| page_end | integer | NULL | — |
| kind | text | NOT NULL | 'heading'::text |
| snippet | text | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `pdf_sections_document_id_fkey`: FOREIGN KEY (document_id) REFERENCES pdf_documents(id) ON DELETE CASCADE
- `pdf_sections_parent_id_fkey`: FOREIGN KEY (parent_id) REFERENCES pdf_sections(id) ON DELETE CASCADE
- `pdf_sections_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `pdf_sections_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX pdf_sections_doc_idx ON public.pdf_sections USING btree (document_id, sort_order)
- CREATE UNIQUE INDEX pdf_sections_pkey ON public.pdf_sections USING btree (id)
- CREATE INDEX pdf_sections_user_idx ON public.pdf_sections USING btree (user_id)

### Triggers

- none

### Policies

- `Users manage their own pdf sections` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- pdf_sections.parent_id → pdf_sections
- pdf_reading_progress.current_section_id → pdf_sections
- pdf_chunks.section_id → pdf_sections
## pdf_selection_marks

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| document_id | uuid | NOT NULL | — |
| kind | text | NOT NULL | — |
| color | text | NULL | — |
| page | integer | NOT NULL | — |
| selected_text | text | NOT NULL | — |
| chapter_title | text | NULL | — |
| note | text | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `pdf_selection_marks_kind_check`: CHECK ((kind = ANY (ARRAY['highlight'::text, 'bookmark'::text])))
- `pdf_selection_marks_document_id_fkey`: FOREIGN KEY (document_id) REFERENCES pdf_documents(id) ON DELETE CASCADE
- `pdf_selection_marks_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `pdf_selection_marks_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX pdf_selection_marks_pkey ON public.pdf_selection_marks USING btree (id)
- CREATE INDEX pdf_selection_marks_user_doc_idx ON public.pdf_selection_marks USING btree (user_id, document_id, page)

### Triggers

- none

### Policies

- `Users manage their own selection marks` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## profiles

- RLS: ENABLED | Rows (live est.): 2

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | — |
| full_name | text | NULL | — |
| avatar_url | text | NULL | — |
| bio | text | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |
| onboarding_completed_at | timestamp with time zone | NULL | — |
| onboarding_skipped_at | timestamp with time zone | NULL | — |
| onboarding_step | smallint | NOT NULL | 0 |
| learner_profile | jsonb | NOT NULL | '{}'::jsonb |
| institution_name | text | NULL | — |
| institution_kind | text | NULL | — |
| city | text | NULL | — |
| state | text | NULL | — |

### Constraints

- `profiles_id_fkey`: FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE
- `profiles_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX profiles_onboarding_state_idx ON public.profiles USING btree (id) WHERE ((onboarding_completed_at IS NULL) AND (onboarding_skipped_at IS NULL))
- CREATE UNIQUE INDEX profiles_pkey ON public.profiles USING btree (id)

### Triggers

- `trg_sync_profile_communities`: CREATE TRIGGER trg_sync_profile_communities AFTER INSERT OR UPDATE OF institution_name, institution_kind, city, state ON public.profiles FOR EACH ROW EXECUTE FUNCTION sync_profile_communities()

### Policies

- `profiles_insert_own` (INSERT, roles={authenticated}) WITH CHECK ((auth.uid() = id))
- `profiles_select_admin` (SELECT, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role))
- `profiles_select_own` (SELECT, roles={authenticated}) USING ((auth.uid() = id))
- `profiles_update_own` (UPDATE, roles={authenticated}) USING ((auth.uid() = id)) WITH CHECK ((auth.uid() = id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## pyq_bookmarks

- RLS: ENABLED | Rows (live est.): 1

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| question_id | uuid | NOT NULL | — |
| note | text | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `pyq_bookmarks_question_id_fkey`: FOREIGN KEY (question_id) REFERENCES pyq_questions(id) ON DELETE CASCADE
- `pyq_bookmarks_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `pyq_bookmarks_pkey`: PRIMARY KEY (id)
- `pyq_bookmarks_user_id_question_id_key`: UNIQUE (user_id, question_id)

### Indexes

- CREATE INDEX idx_pyq_bookmarks_user ON public.pyq_bookmarks USING btree (user_id, created_at DESC)
- CREATE UNIQUE INDEX pyq_bookmarks_pkey ON public.pyq_bookmarks USING btree (id)
- CREATE UNIQUE INDEX pyq_bookmarks_user_id_question_id_key ON public.pyq_bookmarks USING btree (user_id, question_id)

### Triggers

- none

### Policies

- `Users manage own PYQ bookmarks` (ALL, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## pyq_clusters

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| exam_id | uuid | NOT NULL | — |
| subject_id | uuid | NULL | — |
| chapter_id | uuid | NULL | — |
| topic_id | uuid | NULL | — |
| concept_id | uuid | NULL | — |
| centroid | vector(1536) | NULL | — |
| size | integer | NOT NULL | 0 |
| canonical_question_id | uuid | NULL | — |
| label | text | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `pyq_clusters_canonical_question_id_fkey`: FOREIGN KEY (canonical_question_id) REFERENCES pyq_questions(id) ON DELETE SET NULL
- `pyq_clusters_chapter_id_fkey`: FOREIGN KEY (chapter_id) REFERENCES exam_chapters(id) ON DELETE SET NULL
- `pyq_clusters_concept_id_fkey`: FOREIGN KEY (concept_id) REFERENCES concepts(id) ON DELETE SET NULL
- `pyq_clusters_exam_id_fkey`: FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
- `pyq_clusters_subject_id_fkey`: FOREIGN KEY (subject_id) REFERENCES exam_subjects(id) ON DELETE SET NULL
- `pyq_clusters_topic_id_fkey`: FOREIGN KEY (topic_id) REFERENCES exam_topics(id) ON DELETE SET NULL
- `pyq_clusters_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX idx_pyq_clusters_concept ON public.pyq_clusters USING btree (concept_id)
- CREATE INDEX idx_pyq_clusters_exam ON public.pyq_clusters USING btree (exam_id)
- CREATE UNIQUE INDEX pyq_clusters_pkey ON public.pyq_clusters USING btree (id)

### Triggers

- `trg_pyq_clusters_updated`: CREATE TRIGGER trg_pyq_clusters_updated BEFORE UPDATE ON public.pyq_clusters FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `pyq_clusters read all` (SELECT, roles={authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- pyq_question_clusters.cluster_id → pyq_clusters
## pyq_concept_weights

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| exam_id | uuid | NOT NULL | — |
| concept_id | uuid | NULL | — |
| subject_id | uuid | NULL | — |
| chapter_id | uuid | NULL | — |
| topic_id | uuid | NULL | — |
| frequency | integer | NOT NULL | 0 |
| weighted_frequency | numeric | NOT NULL | 0 |
| trend_slope | numeric | NOT NULL | 0 |
| last_seen_year | integer | NULL | — |
| difficulty_mean | numeric | NULL | — |
| predicted_importance | numeric | NOT NULL | 0 |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `pyq_concept_weights_chapter_id_fkey`: FOREIGN KEY (chapter_id) REFERENCES exam_chapters(id) ON DELETE SET NULL
- `pyq_concept_weights_concept_id_fkey`: FOREIGN KEY (concept_id) REFERENCES concepts(id) ON DELETE CASCADE
- `pyq_concept_weights_exam_id_fkey`: FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
- `pyq_concept_weights_subject_id_fkey`: FOREIGN KEY (subject_id) REFERENCES exam_subjects(id) ON DELETE SET NULL
- `pyq_concept_weights_topic_id_fkey`: FOREIGN KEY (topic_id) REFERENCES exam_topics(id) ON DELETE SET NULL
- `pyq_concept_weights_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX idx_pyq_cw_exam_importance ON public.pyq_concept_weights USING btree (exam_id, predicted_importance DESC)
- CREATE UNIQUE INDEX pyq_concept_weights_pkey ON public.pyq_concept_weights USING btree (id)
- CREATE UNIQUE INDEX uq_pyq_cw_exam_concept ON public.pyq_concept_weights USING btree (exam_id, COALESCE(concept_id, '00000000-0000-0000-0000-000000000000'::uuid), COALESCE(topic_id, '00000000-0000-0000-0000-000000000000'::uuid), COALESCE(chapter_id, '00000000-0000-0000-0000-000000000000'::uuid))

### Triggers

- `trg_pyq_cw_updated`: CREATE TRIGGER trg_pyq_cw_updated BEFORE UPDATE ON public.pyq_concept_weights FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `pyq_concept_weights read all` (SELECT, roles={authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## pyq_embeddings

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| question_id | uuid | NOT NULL | — |
| embedding | vector(1536) | NOT NULL | — |
| model_version | text | NOT NULL | 'openai/text-embedding-3-small'::text |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `pyq_embeddings_question_id_fkey`: FOREIGN KEY (question_id) REFERENCES pyq_questions(id) ON DELETE CASCADE
- `pyq_embeddings_pkey`: PRIMARY KEY (question_id)

### Indexes

- CREATE INDEX idx_pyq_embeddings_hnsw ON public.pyq_embeddings USING hnsw (embedding vector_cosine_ops)
- CREATE UNIQUE INDEX pyq_embeddings_pkey ON public.pyq_embeddings USING btree (question_id)

### Triggers

- `trg_pyq_embeddings_updated`: CREATE TRIGGER trg_pyq_embeddings_updated BEFORE UPDATE ON public.pyq_embeddings FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- none

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## pyq_flags

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| question_id | uuid | NOT NULL | — |
| flag_type | text | NOT NULL | 'review'::text |
| reason | text | NULL | — |
| resolved_at | timestamp with time zone | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `pyq_flags_question_id_fkey`: FOREIGN KEY (question_id) REFERENCES pyq_questions(id) ON DELETE CASCADE
- `pyq_flags_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `pyq_flags_pkey`: PRIMARY KEY (id)
- `pyq_flags_user_id_question_id_flag_type_key`: UNIQUE (user_id, question_id, flag_type)

### Indexes

- CREATE INDEX idx_pyq_flags_user ON public.pyq_flags USING btree (user_id, created_at DESC)
- CREATE UNIQUE INDEX pyq_flags_pkey ON public.pyq_flags USING btree (id)
- CREATE UNIQUE INDEX pyq_flags_user_id_question_id_flag_type_key ON public.pyq_flags USING btree (user_id, question_id, flag_type)

### Triggers

- none

### Policies

- `Users manage own PYQ flags` (ALL, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## pyq_papers

- RLS: ENABLED | Rows (live est.): 4

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| exam_id | uuid | NOT NULL | — |
| year | integer | NOT NULL | — |
| paper_name | text | NULL | — |
| shift | text | NULL | — |
| paper_date | date | NULL | — |
| language | text | NULL | 'en'::text |
| source | text | NULL | — |
| source_url | text | NULL | — |
| duration_minutes | integer | NULL | — |
| total_marks | numeric | NULL | — |
| total_questions | integer | NULL | — |
| is_official | boolean | NOT NULL | true |
| metadata | jsonb | NOT NULL | '{}'::jsonb |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `pyq_papers_exam_id_fkey`: FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
- `pyq_papers_pkey`: PRIMARY KEY (id)
- `pyq_papers_exam_id_year_paper_name_shift_key`: UNIQUE (exam_id, year, paper_name, shift)

### Indexes

- CREATE INDEX idx_pyq_papers_exam_year ON public.pyq_papers USING btree (exam_id, year DESC)
- CREATE UNIQUE INDEX pyq_papers_exam_id_year_paper_name_shift_key ON public.pyq_papers USING btree (exam_id, year, paper_name, shift)
- CREATE UNIQUE INDEX pyq_papers_pkey ON public.pyq_papers USING btree (id)

### Triggers

- `trg_pyq_papers_touch`: CREATE TRIGGER trg_pyq_papers_touch BEFORE UPDATE ON public.pyq_papers FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `Only admins can modify PYQ papers` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `PYQ papers are viewable by everyone` (SELECT, roles={public}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- pyq_questions.paper_id → pyq_papers
## pyq_practice_sessions

- RLS: ENABLED | Rows (live est.): 4

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| exam_id | uuid | NULL | — |
| mode | pyq_session_mode | NOT NULL | — |
| source | pyq_session_source | NOT NULL | 'mixed'::pyq_session_source |
| status | pyq_session_status | NOT NULL | 'in_progress'::pyq_session_status |
| is_timed | boolean | NOT NULL | false |
| time_limit_seconds | integer | NULL | — |
| filters | jsonb | NOT NULL | '{}'::jsonb |
| question_ids | uuid[] | NOT NULL | '{}'::uuid[] |
| total_questions | integer | NOT NULL | 0 |
| started_at | timestamp with time zone | NOT NULL | now() |
| submitted_at | timestamp with time zone | NULL | — |
| duration_seconds | integer | NULL | 0 |
| answered_count | integer | NOT NULL | 0 |
| correct_count | integer | NOT NULL | 0 |
| wrong_count | integer | NOT NULL | 0 |
| skipped_count | integer | NOT NULL | 0 |
| score | numeric | NULL | 0 |
| max_score | numeric | NULL | 0 |
| accuracy | numeric | NULL | — |
| avg_time_per_question | numeric | NULL | — |
| weak_topics | jsonb | NOT NULL | '[]'::jsonb |
| strong_topics | jsonb | NOT NULL | '[]'::jsonb |
| topic_breakdown | jsonb | NOT NULL | '{}'::jsonb |
| report | jsonb | NOT NULL | '{}'::jsonb |
| confidence_score | numeric | NULL | — |
| predicted_readiness | numeric | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `pyq_practice_sessions_exam_id_fkey`: FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE SET NULL
- `pyq_practice_sessions_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `pyq_practice_sessions_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX idx_pyq_sessions_status ON public.pyq_practice_sessions USING btree (user_id, status)
- CREATE INDEX idx_pyq_sessions_user ON public.pyq_practice_sessions USING btree (user_id, created_at DESC)
- CREATE UNIQUE INDEX pyq_practice_sessions_pkey ON public.pyq_practice_sessions USING btree (id)

### Triggers

- `pyq_session_intelligence_trg`: CREATE TRIGGER pyq_session_intelligence_trg AFTER UPDATE ON public.pyq_practice_sessions FOR EACH ROW EXECUTE FUNCTION tg_pyq_session_intelligence()
- `trg_pyq_sessions_touch`: CREATE TRIGGER trg_pyq_sessions_touch BEFORE UPDATE ON public.pyq_practice_sessions FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `Users manage own PYQ sessions` (ALL, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- pyq_session_attempts.session_id → pyq_practice_sessions
## pyq_question_clusters

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| question_id | uuid | NOT NULL | — |
| cluster_id | uuid | NOT NULL | — |
| similarity | numeric | NOT NULL | 0 |

### Constraints

- `pyq_question_clusters_cluster_id_fkey`: FOREIGN KEY (cluster_id) REFERENCES pyq_clusters(id) ON DELETE CASCADE
- `pyq_question_clusters_question_id_fkey`: FOREIGN KEY (question_id) REFERENCES pyq_questions(id) ON DELETE CASCADE
- `pyq_question_clusters_pkey`: PRIMARY KEY (question_id, cluster_id)

### Indexes

- CREATE INDEX idx_pyq_qc_cluster ON public.pyq_question_clusters USING btree (cluster_id)
- CREATE UNIQUE INDEX pyq_question_clusters_pkey ON public.pyq_question_clusters USING btree (question_id, cluster_id)

### Triggers

- none

### Policies

- `pyq_question_clusters read all` (SELECT, roles={authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## pyq_questions

- RLS: ENABLED | Rows (live est.): 16

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| paper_id | uuid | NULL | — |
| exam_id | uuid | NOT NULL | — |
| subject | text | NULL | — |
| chapter | text | NULL | — |
| topic | text | NULL | — |
| subject_id | uuid | NULL | — |
| chapter_id | uuid | NULL | — |
| topic_id | uuid | NULL | — |
| concept_id | uuid | NULL | — |
| question_type | pyq_question_type | NOT NULL | 'mcq_single'::pyq_question_type |
| question_number | integer | NULL | — |
| stem | text | NOT NULL | — |
| stem_html | text | NULL | — |
| passage | text | NULL | — |
| options | jsonb | NOT NULL | '[]'::jsonb |
| correct_answer | jsonb | NOT NULL | '[]'::jsonb |
| explanation | text | NULL | — |
| explanation_html | text | NULL | — |
| hints | jsonb | NOT NULL | '[]'::jsonb |
| difficulty | pyq_difficulty | NOT NULL | 'medium'::pyq_difficulty |
| year | integer | NULL | — |
| marks | numeric | NULL | 1 |
| negative_marks | numeric | NULL | 0 |
| expected_time_seconds | integer | NULL | 90 |
| tags | text[] | NOT NULL | '{}'::text[] |
| source | text | NULL | — |
| is_ai_generated | boolean | NOT NULL | false |
| ai_model | text | NULL | — |
| quality_score | numeric | NULL | — |
| times_asked | integer | NOT NULL | 1 |
| metadata | jsonb | NOT NULL | '{}'::jsonb |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |
| created_by | uuid | NULL | — |

### Constraints

- `pyq_questions_chapter_id_fkey`: FOREIGN KEY (chapter_id) REFERENCES exam_chapters(id) ON DELETE SET NULL
- `pyq_questions_concept_id_fkey`: FOREIGN KEY (concept_id) REFERENCES concepts(id) ON DELETE SET NULL
- `pyq_questions_created_by_fkey`: FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL
- `pyq_questions_exam_id_fkey`: FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
- `pyq_questions_paper_id_fkey`: FOREIGN KEY (paper_id) REFERENCES pyq_papers(id) ON DELETE SET NULL
- `pyq_questions_subject_id_fkey`: FOREIGN KEY (subject_id) REFERENCES exam_subjects(id) ON DELETE SET NULL
- `pyq_questions_topic_id_fkey`: FOREIGN KEY (topic_id) REFERENCES exam_topics(id) ON DELETE SET NULL
- `pyq_questions_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX idx_pyq_q_ai ON public.pyq_questions USING btree (is_ai_generated)
- CREATE INDEX idx_pyq_q_difficulty ON public.pyq_questions USING btree (difficulty)
- CREATE INDEX idx_pyq_q_exam ON public.pyq_questions USING btree (exam_id)
- CREATE INDEX idx_pyq_q_exam_chapter ON public.pyq_questions USING btree (exam_id, chapter)
- CREATE INDEX idx_pyq_q_exam_subject ON public.pyq_questions USING btree (exam_id, subject)
- CREATE INDEX idx_pyq_q_exam_topic ON public.pyq_questions USING btree (exam_id, topic)
- CREATE INDEX idx_pyq_q_exam_year ON public.pyq_questions USING btree (exam_id, year DESC)
- CREATE INDEX idx_pyq_q_stem_fts ON public.pyq_questions USING gin (to_tsvector('english'::regconfig, stem))
- CREATE INDEX idx_pyq_q_tags ON public.pyq_questions USING gin (tags)
- CREATE UNIQUE INDEX pyq_questions_pkey ON public.pyq_questions USING btree (id)

### Triggers

- `trg_pyq_questions_touch`: CREATE TRIGGER trg_pyq_questions_touch BEFORE UPDATE ON public.pyq_questions FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `Only admins can modify PYQ questions` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `PYQ questions are viewable by everyone` (SELECT, roles={public}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- pyq_bookmarks.question_id → pyq_questions
- pyq_flags.question_id → pyq_questions
- pyq_session_attempts.question_id → pyq_questions
- pyq_embeddings.question_id → pyq_questions
- pyq_clusters.canonical_question_id → pyq_questions
- pyq_question_clusters.question_id → pyq_questions
- content_extracted_items.pyq_question_id → pyq_questions
## pyq_session_attempts

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| session_id | uuid | NOT NULL | — |
| user_id | uuid | NOT NULL | — |
| question_id | uuid | NOT NULL | — |
| question_index | integer | NOT NULL | — |
| user_answer | jsonb | NULL | — |
| is_correct | boolean | NULL | — |
| is_skipped | boolean | NOT NULL | false |
| is_flagged | boolean | NOT NULL | false |
| time_taken_seconds | integer | NULL | 0 |
| confidence | text | NULL | — |
| marks_awarded | numeric | NULL | 0 |
| answered_at | timestamp with time zone | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `pyq_session_attempts_question_id_fkey`: FOREIGN KEY (question_id) REFERENCES pyq_questions(id) ON DELETE CASCADE
- `pyq_session_attempts_session_id_fkey`: FOREIGN KEY (session_id) REFERENCES pyq_practice_sessions(id) ON DELETE CASCADE
- `pyq_session_attempts_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `pyq_session_attempts_pkey`: PRIMARY KEY (id)
- `pyq_session_attempts_session_id_question_id_key`: UNIQUE (session_id, question_id)

### Indexes

- CREATE INDEX idx_pyq_attempts_session ON public.pyq_session_attempts USING btree (session_id, question_index)
- CREATE INDEX idx_pyq_attempts_user_q ON public.pyq_session_attempts USING btree (user_id, question_id)
- CREATE UNIQUE INDEX pyq_session_attempts_pkey ON public.pyq_session_attempts USING btree (id)
- CREATE UNIQUE INDEX pyq_session_attempts_session_id_question_id_key ON public.pyq_session_attempts USING btree (session_id, question_id)

### Triggers

- none

### Policies

- `Users manage own PYQ attempts` (ALL, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## pyq_yearly_stats

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| exam_id | uuid | NOT NULL | — |
| year | integer | NOT NULL | — |
| subject_id | uuid | NULL | — |
| chapter_id | uuid | NULL | — |
| topic_id | uuid | NULL | — |
| count | integer | NOT NULL | 0 |
| avg_difficulty | numeric | NULL | — |
| avg_marks | numeric | NULL | — |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `pyq_yearly_stats_chapter_id_fkey`: FOREIGN KEY (chapter_id) REFERENCES exam_chapters(id) ON DELETE SET NULL
- `pyq_yearly_stats_exam_id_fkey`: FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
- `pyq_yearly_stats_subject_id_fkey`: FOREIGN KEY (subject_id) REFERENCES exam_subjects(id) ON DELETE SET NULL
- `pyq_yearly_stats_topic_id_fkey`: FOREIGN KEY (topic_id) REFERENCES exam_topics(id) ON DELETE SET NULL
- `pyq_yearly_stats_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX pyq_yearly_stats_pkey ON public.pyq_yearly_stats USING btree (id)
- CREATE UNIQUE INDEX uq_pyq_ys_exam_year_topic ON public.pyq_yearly_stats USING btree (exam_id, year, COALESCE(subject_id, '00000000-0000-0000-0000-000000000000'::uuid), COALESCE(chapter_id, '00000000-0000-0000-0000-000000000000'::uuid), COALESCE(topic_id, '00000000-0000-0000-0000-000000000000'::uuid))

### Triggers

- `trg_pyq_ys_updated`: CREATE TRIGGER trg_pyq_ys_updated BEFORE UPDATE ON public.pyq_yearly_stats FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `pyq_yearly_stats read all` (SELECT, roles={authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## quest_attempts

- RLS: ENABLED | Rows (live est.): 14

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| quest_id | uuid | NOT NULL | — |
| status | text | NOT NULL | 'in_progress'::text |
| current_room_index | integer | NOT NULL | 0 |
| hints_used | integer | NOT NULL | 0 |
| retries | integer | NOT NULL | 0 |
| accuracy_pct | numeric(5,2) | NULL | — |
| avg_time_ms | integer | NULL | — |
| medal | text | NULL | — |
| xp_earned | integer | NOT NULL | 0 |
| state | jsonb | NOT NULL | '{}'::jsonb |
| started_at | timestamp with time zone | NOT NULL | now() |
| completed_at | timestamp with time zone | NULL | — |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `quest_attempts_medal_check`: CHECK ((medal = ANY (ARRAY['bronze'::text, 'silver'::text, 'gold'::text, 'diamond'::text, 'master'::text, 'legend'::text])))
- `quest_attempts_status_check`: CHECK ((status = ANY (ARRAY['in_progress'::text, 'completed'::text, 'abandoned'::text])))
- `quest_attempts_quest_id_fkey`: FOREIGN KEY (quest_id) REFERENCES quest_definitions(id) ON DELETE CASCADE
- `quest_attempts_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `quest_attempts_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX quest_attempts_pkey ON public.quest_attempts USING btree (id)
- CREATE INDEX quest_attempts_quest_idx ON public.quest_attempts USING btree (quest_id)
- CREATE INDEX quest_attempts_user_idx ON public.quest_attempts USING btree (user_id)

### Triggers

- `quest_attempts_touch`: CREATE TRIGGER quest_attempts_touch BEFORE UPDATE ON public.quest_attempts FOR EACH ROW EXECUTE FUNCTION quest_touch_updated_at()

### Policies

- `Users create own quest attempts` (INSERT, roles={public}) WITH CHECK ((auth.uid() = user_id))
- `Users delete own quest attempts` (DELETE, roles={public}) USING ((auth.uid() = user_id))
- `Users read own quest attempts` (SELECT, roles={public}) USING ((auth.uid() = user_id))
- `Users update own quest attempts` (UPDATE, roles={public}) USING ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- quest_room_results.attempt_id → quest_attempts
## quest_definitions

- RLS: ENABLED | Rows (live est.): 8

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| owner_id | uuid | NOT NULL | — |
| title | text | NOT NULL | — |
| subtitle | text | NULL | — |
| source_kind | text | NOT NULL | — |
| source_id | text | NULL | — |
| exam | text | NULL | — |
| subject | text | NULL | — |
| chapter | text | NULL | — |
| difficulty | text | NOT NULL | 'balanced'::text |
| estimated_minutes | integer | NOT NULL | 15 |
| concept_keys | jsonb | NOT NULL | '[]'::jsonb |
| blueprint | jsonb | NOT NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `quest_definitions_difficulty_check`: CHECK ((difficulty = ANY (ARRAY['gentle'::text, 'balanced'::text, 'intense'::text])))
- `quest_definitions_source_kind_check`: CHECK ((source_kind = ANY (ARRAY['chapter'::text, 'document'::text, 'note'::text, 'mock'::text, 'pyq'::text, 'manual'::text])))
- `quest_definitions_owner_id_fkey`: FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `quest_definitions_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX quest_definitions_owner_idx ON public.quest_definitions USING btree (owner_id)
- CREATE UNIQUE INDEX quest_definitions_pkey ON public.quest_definitions USING btree (id)
- CREATE INDEX quest_definitions_source_idx ON public.quest_definitions USING btree (source_kind, source_id)

### Triggers

- `quest_definitions_touch`: CREATE TRIGGER quest_definitions_touch BEFORE UPDATE ON public.quest_definitions FOR EACH ROW EXECUTE FUNCTION quest_touch_updated_at()

### Policies

- `Users create own quests` (INSERT, roles={public}) WITH CHECK ((auth.uid() = owner_id))
- `Users delete own quests` (DELETE, roles={public}) USING ((auth.uid() = owner_id))
- `Users read own quests` (SELECT, roles={public}) USING ((auth.uid() = owner_id))
- `Users update own quests` (UPDATE, roles={public}) USING ((auth.uid() = owner_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- quest_attempts.quest_id → quest_definitions
- quest_room_results.quest_id → quest_definitions
## quest_room_results

- RLS: ENABLED | Rows (live est.): 7

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| attempt_id | uuid | NOT NULL | — |
| quest_id | uuid | NOT NULL | — |
| room_index | integer | NOT NULL | — |
| challenge_kind | text | NOT NULL | — |
| accuracy_pct | numeric(5,2) | NOT NULL | — |
| time_ms | integer | NOT NULL | — |
| hints_used | integer | NOT NULL | 0 |
| concept_keys | jsonb | NOT NULL | '[]'::jsonb |
| raw_result | jsonb | NOT NULL | '{}'::jsonb |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `quest_room_results_attempt_id_fkey`: FOREIGN KEY (attempt_id) REFERENCES quest_attempts(id) ON DELETE CASCADE
- `quest_room_results_quest_id_fkey`: FOREIGN KEY (quest_id) REFERENCES quest_definitions(id) ON DELETE CASCADE
- `quest_room_results_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `quest_room_results_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX quest_room_results_attempt_idx ON public.quest_room_results USING btree (attempt_id)
- CREATE UNIQUE INDEX quest_room_results_pkey ON public.quest_room_results USING btree (id)
- CREATE INDEX quest_room_results_user_idx ON public.quest_room_results USING btree (user_id)

### Triggers

- none

### Policies

- `Users insert own quest room results` (INSERT, roles={public}) WITH CHECK ((auth.uid() = user_id))
- `Users read own quest room results` (SELECT, roles={public}) USING ((auth.uid() = user_id))
- `Users update own quest room results` (UPDATE, roles={public}) USING ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## questions

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| quiz_id | uuid | NOT NULL | — |
| question | text | NOT NULL | — |
| options | jsonb | NOT NULL | — |
| correct_index | integer | NOT NULL | — |
| explanation | text | NULL | — |
| sort_order | integer | NOT NULL | 0 |

### Constraints

- `questions_quiz_id_fkey`: FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
- `questions_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX idx_questions_quiz_order ON public.questions USING btree (quiz_id, sort_order)
- CREATE UNIQUE INDEX questions_pkey ON public.questions USING btree (id)

### Triggers

- none

### Policies

- `questions_admin_write` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `questions_select_admin` (SELECT, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- bookmarks.question_id → questions
## quiz_attempts

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| quiz_id | uuid | NOT NULL | — |
| score | numeric | NOT NULL | 0 |
| correct_count | integer | NOT NULL | 0 |
| total_count | integer | NOT NULL | 0 |
| duration_seconds | integer | NOT NULL | 0 |
| answers | jsonb | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `quiz_attempts_quiz_id_fkey`: FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
- `quiz_attempts_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `quiz_attempts_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX idx_quiz_attempts_quiz ON public.quiz_attempts USING btree (quiz_id)
- CREATE INDEX idx_quiz_attempts_user_time ON public.quiz_attempts USING btree (user_id, created_at DESC)
- CREATE UNIQUE INDEX quiz_attempts_pkey ON public.quiz_attempts USING btree (id)

### Triggers

- `quiz_attempts_capture_mistakes`: CREATE TRIGGER quiz_attempts_capture_mistakes AFTER INSERT ON public.quiz_attempts FOR EACH ROW EXECUTE FUNCTION on_quiz_attempt_capture_mistakes()
- `trg_quiz_attempt_gamify`: CREATE TRIGGER trg_quiz_attempt_gamify AFTER INSERT ON public.quiz_attempts FOR EACH ROW EXECUTE FUNCTION on_quiz_attempt_gamify()

### Policies

- `attempts_select_admin` (SELECT, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role))
- `attempts_select_own` (SELECT, roles={authenticated}) USING ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE
- authenticated: MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- answer_confidence.attempt_id → quiz_attempts
## quizzes

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| subject_id | uuid | NULL | — |
| chapter_id | uuid | NULL | — |
| title | text | NOT NULL | — |
| description | text | NULL | — |
| duration_seconds | integer | NOT NULL | 600 |
| negative_marking | numeric | NOT NULL | 0 |
| marks_per_question | numeric | NOT NULL | 1 |
| is_daily | boolean | NOT NULL | false |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `quizzes_chapter_id_fkey`: FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE SET NULL
- `quizzes_subject_id_fkey`: FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL
- `quizzes_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX idx_quizzes_chapter ON public.quizzes USING btree (chapter_id)
- CREATE INDEX idx_quizzes_subject ON public.quizzes USING btree (subject_id)
- CREATE UNIQUE INDEX quizzes_pkey ON public.quizzes USING btree (id)

### Triggers

- none

### Policies

- `quizzes_admin_write` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `quizzes_public_read` (SELECT, roles={anon,authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- questions.quiz_id → quizzes
- quiz_attempts.quiz_id → quizzes
- ai_quiz_generations.generated_quiz_id → quizzes
- nova_recommendations.quiz_id → quizzes
## raman_analytics_events

- RLS: ENABLED | Rows (live est.): 3

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| conversation_id | text | NULL | — |
| surface | text | NULL | — |
| event_type | text | NOT NULL | — |
| subject | text | NULL | — |
| chapter | text | NULL | — |
| concept | text | NULL | — |
| exam | text | NULL | — |
| quality_score | numeric(5,2) | NULL | — |
| self_review | jsonb | NOT NULL | '{}'::jsonb |
| signals | jsonb | NOT NULL | '{}'::jsonb |
| related_event_id | uuid | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `raman_analytics_events_related_event_id_fkey`: FOREIGN KEY (related_event_id) REFERENCES raman_analytics_events(id) ON DELETE SET NULL
- `raman_analytics_events_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `raman_analytics_events_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX raman_analytics_events_conversation_idx ON public.raman_analytics_events USING btree (conversation_id) WHERE (conversation_id IS NOT NULL)
- CREATE UNIQUE INDEX raman_analytics_events_pkey ON public.raman_analytics_events USING btree (id)
- CREATE INDEX raman_analytics_events_type_idx ON public.raman_analytics_events USING btree (event_type)
- CREATE INDEX raman_analytics_events_user_created_idx ON public.raman_analytics_events USING btree (user_id, created_at DESC)

### Triggers

- none

### Policies

- `Users insert their own raman analytics` (INSERT, roles={authenticated}) WITH CHECK ((auth.uid() = user_id))
- `Users read their own raman analytics` (SELECT, roles={authenticated}) USING ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- raman_analytics_events.related_event_id → raman_analytics_events
## raman_artifacts

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| conversation_id | uuid | NULL | — |
| message_id | uuid | NULL | — |
| kind | text | NOT NULL | — |
| title | text | NOT NULL | — |
| payload | jsonb | NOT NULL | '{}'::jsonb |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `raman_artifacts_kind_check`: CHECK ((kind = ANY (ARRAY['note'::text, 'flashcards'::text, 'mindmap'::text, 'infographic'::text, 'quiz'::text, 'summary'::text, 'other'::text])))
- `raman_artifacts_conversation_id_fkey`: FOREIGN KEY (conversation_id) REFERENCES raman_conversations(id) ON DELETE SET NULL
- `raman_artifacts_message_id_fkey`: FOREIGN KEY (message_id) REFERENCES raman_messages(id) ON DELETE SET NULL
- `raman_artifacts_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `raman_artifacts_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX raman_artifacts_conv_idx ON public.raman_artifacts USING btree (conversation_id)
- CREATE UNIQUE INDEX raman_artifacts_pkey ON public.raman_artifacts USING btree (id)
- CREATE INDEX raman_artifacts_user_idx ON public.raman_artifacts USING btree (user_id, updated_at DESC)

### Triggers

- none

### Policies

- `own artifacts` (ALL, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## raman_conversations

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| title | text | NOT NULL | 'New conversation'::text |
| surface | text | NULL | — |
| context | jsonb | NOT NULL | '{}'::jsonb |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |
| last_message_at | timestamp with time zone | NULL | — |

### Constraints

- `raman_conversations_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `raman_conversations_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX raman_conversations_pkey ON public.raman_conversations USING btree (id)
- CREATE INDEX raman_conversations_user_updated_idx ON public.raman_conversations USING btree (user_id, updated_at DESC)

### Triggers

- none

### Policies

- `own conversations` (ALL, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- raman_messages.conversation_id → raman_conversations
- raman_artifacts.conversation_id → raman_conversations
## raman_messages

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| conversation_id | uuid | NOT NULL | — |
| user_id | uuid | NOT NULL | — |
| role | text | NOT NULL | — |
| content | text | NOT NULL | — |
| context | jsonb | NOT NULL | '{}'::jsonb |
| tokens_prompt | integer | NULL | — |
| tokens_completion | integer | NULL | — |
| model | text | NULL | — |
| provider | text | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `raman_messages_role_check`: CHECK ((role = ANY (ARRAY['user'::text, 'assistant'::text, 'system'::text])))
- `raman_messages_conversation_id_fkey`: FOREIGN KEY (conversation_id) REFERENCES raman_conversations(id) ON DELETE CASCADE
- `raman_messages_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `raman_messages_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX raman_messages_conv_idx ON public.raman_messages USING btree (conversation_id, created_at)
- CREATE UNIQUE INDEX raman_messages_pkey ON public.raman_messages USING btree (id)
- CREATE INDEX raman_messages_user_idx ON public.raman_messages USING btree (user_id, created_at DESC)

### Triggers

- `raman_messages_touch`: CREATE TRIGGER raman_messages_touch AFTER INSERT ON public.raman_messages FOR EACH ROW EXECUTE FUNCTION raman_touch_conversation()

### Policies

- `own messages` (ALL, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- raman_artifacts.message_id → raman_messages
## raman_priority_scores

- RLS: ENABLED | Rows (live est.): 2

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| concept_id | uuid | NOT NULL | — |
| score | numeric | NOT NULL | 0 |
| factors | jsonb | NOT NULL | '{}'::jsonb |
| confidence | numeric | NOT NULL | 0.5 |
| computed_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `raman_priority_scores_concept_id_fkey`: FOREIGN KEY (concept_id) REFERENCES concepts(id) ON DELETE CASCADE
- `raman_priority_scores_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `raman_priority_scores_pkey`: PRIMARY KEY (id)
- `raman_priority_scores_user_id_concept_id_key`: UNIQUE (user_id, concept_id)

### Indexes

- CREATE UNIQUE INDEX raman_priority_scores_pkey ON public.raman_priority_scores USING btree (id)
- CREATE UNIQUE INDEX raman_priority_scores_user_id_concept_id_key ON public.raman_priority_scores USING btree (user_id, concept_id)
- CREATE INDEX raman_priority_scores_user_score_idx ON public.raman_priority_scores USING btree (user_id, score DESC)

### Triggers

- none

### Policies

- `raman_priority_scores_modify_own` (ALL, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))
- `raman_priority_scores_select_own` (SELECT, roles={authenticated}) USING ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## raman_rate_buckets

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| user_id | uuid | NOT NULL | — |
| bucket | timestamp with time zone | NOT NULL | — |
| count | integer | NOT NULL | 0 |

### Constraints

- `raman_rate_buckets_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `raman_rate_buckets_pkey`: PRIMARY KEY (user_id, bucket)

### Indexes

- CREATE UNIQUE INDEX raman_rate_buckets_pkey ON public.raman_rate_buckets USING btree (user_id, bucket)

### Triggers

- none

### Policies

- `own rate buckets` (ALL, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## raman_user_memory

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| content | text | NOT NULL | — |
| category | text | NULL | — |
| pinned | boolean | NOT NULL | false |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `raman_user_memory_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `raman_user_memory_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX raman_user_memory_pkey ON public.raman_user_memory USING btree (id)
- CREATE INDEX raman_user_memory_user_pinned_idx ON public.raman_user_memory USING btree (user_id, pinned DESC, updated_at DESC)

### Triggers

- `raman_user_memory_set_updated_at`: CREATE TRIGGER raman_user_memory_set_updated_at BEFORE UPDATE ON public.raman_user_memory FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()

### Policies

- `Users manage their own raman memory` (ALL, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## reader_annotations

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| note_id | uuid | NOT NULL | — |
| highlight_id | uuid | NULL | — |
| paragraph_index | integer | NULL | — |
| body | text | NOT NULL | ''::text |
| tags | text[] | NOT NULL | '{}'::text[] |
| pinned | boolean | NOT NULL | false |
| archived | boolean | NOT NULL | false |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `reader_annotations_highlight_id_fkey`: FOREIGN KEY (highlight_id) REFERENCES reader_highlights(id) ON DELETE CASCADE
- `reader_annotations_note_id_fkey`: FOREIGN KEY (note_id) REFERENCES ai_notes(id) ON DELETE CASCADE
- `reader_annotations_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `reader_annotations_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX reader_annotations_pkey ON public.reader_annotations USING btree (id)
- CREATE INDEX reader_annotations_user_note_idx ON public.reader_annotations USING btree (user_id, note_id, created_at DESC)

### Triggers

- `reader_annotations_updated_at`: CREATE TRIGGER reader_annotations_updated_at BEFORE UPDATE ON public.reader_annotations FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()

### Policies

- `own reader_annotations` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## reader_bookmarks

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| note_id | uuid | NOT NULL | — |
| kind | text | NOT NULL | 'paragraph'::text |
| anchor | text | NULL | — |
| paragraph_index | integer | NULL | — |
| name | text | NULL | — |
| pinned | boolean | NOT NULL | false |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `reader_bookmarks_kind_check`: CHECK ((kind = ANY (ARRAY['page'::text, 'paragraph'::text, 'chapter'::text])))
- `reader_bookmarks_note_id_fkey`: FOREIGN KEY (note_id) REFERENCES ai_notes(id) ON DELETE CASCADE
- `reader_bookmarks_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `reader_bookmarks_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX reader_bookmarks_pkey ON public.reader_bookmarks USING btree (id)
- CREATE INDEX reader_bookmarks_user_note_idx ON public.reader_bookmarks USING btree (user_id, note_id, pinned DESC, created_at DESC)

### Triggers

- `reader_bookmarks_updated_at`: CREATE TRIGGER reader_bookmarks_updated_at BEFORE UPDATE ON public.reader_bookmarks FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()

### Policies

- `own reader_bookmarks` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## reader_events

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| note_id | uuid | NULL | — |
| event_type | text | NOT NULL | — |
| payload | jsonb | NOT NULL | '{}'::jsonb |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `reader_events_note_id_fkey`: FOREIGN KEY (note_id) REFERENCES ai_notes(id) ON DELETE CASCADE
- `reader_events_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `reader_events_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX reader_events_note_created_idx ON public.reader_events USING btree (note_id, created_at DESC)
- CREATE UNIQUE INDEX reader_events_pkey ON public.reader_events USING btree (id)
- CREATE INDEX reader_events_user_created_idx ON public.reader_events USING btree (user_id, created_at DESC)

### Triggers

- none

### Policies

- `own reader_events insert` (INSERT, roles={public}) WITH CHECK ((auth.uid() = user_id))
- `own reader_events select` (SELECT, roles={public}) USING ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## reader_highlights

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| note_id | uuid | NOT NULL | — |
| color | text | NOT NULL | 'yellow'::text |
| quote | text | NOT NULL | — |
| prefix | text | NULL | — |
| suffix | text | NULL | — |
| paragraph_index | integer | NULL | — |
| label | text | NULL | — |
| concept | text | NULL | — |
| tags | text[] | NOT NULL | '{}'::text[] |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `reader_highlights_color_check`: CHECK ((color = ANY (ARRAY['yellow'::text, 'green'::text, 'blue'::text, 'pink'::text, 'purple'::text])))
- `reader_highlights_note_id_fkey`: FOREIGN KEY (note_id) REFERENCES ai_notes(id) ON DELETE CASCADE
- `reader_highlights_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `reader_highlights_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX reader_highlights_pkey ON public.reader_highlights USING btree (id)
- CREATE INDEX reader_highlights_user_note_idx ON public.reader_highlights USING btree (user_id, note_id, created_at DESC)

### Triggers

- `reader_highlights_updated_at`: CREATE TRIGGER reader_highlights_updated_at BEFORE UPDATE ON public.reader_highlights FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()

### Policies

- `own reader_highlights` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- reader_annotations.highlight_id → reader_highlights
## recovery_tasks

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| bucket | text | NOT NULL | — |
| kind | text | NOT NULL | — |
| title | text | NOT NULL | — |
| description | text | NULL | — |
| payload | jsonb | NOT NULL | '{}'::jsonb |
| estimated_minutes | integer | NULL | — |
| status | text | NOT NULL | 'pending'::text |
| due_at | timestamp with time zone | NULL | — |
| completed_at | timestamp with time zone | NULL | — |
| source_profile_version | integer | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `recovery_tasks_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX recovery_tasks_pkey ON public.recovery_tasks USING btree (id)
- CREATE INDEX recovery_tasks_user_status_idx ON public.recovery_tasks USING btree (user_id, status, bucket)

### Triggers

- `recovery_tasks_touch`: CREATE TRIGGER recovery_tasks_touch BEFORE UPDATE ON public.recovery_tasks FOR EACH ROW EXECUTE FUNCTION set_updated_at()

### Policies

- `own recovery tasks` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## referral_attributions

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| referral_code | text | NOT NULL | — |
| visitor_hash | text | NOT NULL | — |
| ip_hash | text | NULL | — |
| user_agent_hash | text | NULL | — |
| source | text | NULL | — |
| utm_source | text | NULL | — |
| utm_medium | text | NULL | — |
| utm_campaign | text | NULL | — |
| first_seen_at | timestamp with time zone | NOT NULL | now() |
| expires_at | timestamp with time zone | NOT NULL | (now() + '30 days'::interval) |
| converted_user_id | uuid | NULL | — |
| converted_at | timestamp with time zone | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `referral_attributions_converted_user_id_fkey`: FOREIGN KEY (converted_user_id) REFERENCES auth.users(id) ON DELETE SET NULL
- `referral_attributions_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX idx_ref_attr_code ON public.referral_attributions USING btree (referral_code)
- CREATE INDEX idx_ref_attr_user ON public.referral_attributions USING btree (converted_user_id)
- CREATE INDEX idx_ref_attr_visitor ON public.referral_attributions USING btree (visitor_hash)
- CREATE UNIQUE INDEX referral_attributions_pkey ON public.referral_attributions USING btree (id)

### Triggers

- none

### Policies

- `user reads own conversions` (SELECT, roles={authenticated}) USING ((converted_user_id = auth.uid()))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## referral_campaigns

- RLS: ENABLED | Rows (live est.): 1

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| key | text | NOT NULL | — |
| name | text | NOT NULL | — |
| description | text | NULL | — |
| active | boolean | NOT NULL | true |
| rules | jsonb | NOT NULL | '{}'::jsonb |
| rewards | jsonb | NOT NULL | '{}'::jsonb |
| starts_at | timestamp with time zone | NULL | — |
| ends_at | timestamp with time zone | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |
| season_key | text | NULL | — |
| theme_tokens | jsonb | NOT NULL | '{}'::jsonb |
| reward_multiplier | numeric | NOT NULL | 1 |
| badge_slug | text | NULL | — |

### Constraints

- `referral_campaigns_pkey`: PRIMARY KEY (id)
- `referral_campaigns_key_key`: UNIQUE (key)

### Indexes

- CREATE UNIQUE INDEX referral_campaigns_key_key ON public.referral_campaigns USING btree (key)
- CREATE UNIQUE INDEX referral_campaigns_pkey ON public.referral_campaigns USING btree (id)

### Triggers

- `trg_referral_campaigns_touch`: CREATE TRIGGER trg_referral_campaigns_touch BEFORE UPDATE ON public.referral_campaigns FOR EACH ROW EXECUTE FUNCTION referrals_touch_updated_at()

### Policies

- `campaigns admin write` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `campaigns read` (SELECT, roles={authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## referral_codes

- RLS: ENABLED | Rows (live est.): 2

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| code | text | NOT NULL | — |
| status | text | NOT NULL | 'active'::text |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `referral_codes_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `referral_codes_pkey`: PRIMARY KEY (id)
- `referral_codes_code_key`: UNIQUE (code)
- `referral_codes_user_id_key`: UNIQUE (user_id)

### Indexes

- CREATE UNIQUE INDEX referral_codes_code_key ON public.referral_codes USING btree (code)
- CREATE UNIQUE INDEX referral_codes_pkey ON public.referral_codes USING btree (id)
- CREATE UNIQUE INDEX referral_codes_user_id_key ON public.referral_codes USING btree (user_id)

### Triggers

- `trg_referral_codes_touch`: CREATE TRIGGER trg_referral_codes_touch BEFORE UPDATE ON public.referral_codes FOR EACH ROW EXECUTE FUNCTION referrals_touch_updated_at()

### Policies

- `own referral code read` (SELECT, roles={authenticated}) USING ((auth.uid() = user_id))
- `own referral code update` (UPDATE, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))
- `own referral code write` (INSERT, roles={authenticated}) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## referral_events

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NULL | — |
| referral_id | uuid | NULL | — |
| name | text | NOT NULL | — |
| properties | jsonb | NOT NULL | '{}'::jsonb |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `referral_events_referral_id_fkey`: FOREIGN KEY (referral_id) REFERENCES referral_invites(id) ON DELETE SET NULL
- `referral_events_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL
- `referral_events_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX referral_events_name_idx ON public.referral_events USING btree (name)
- CREATE UNIQUE INDEX referral_events_pkey ON public.referral_events USING btree (id)
- CREATE INDEX referral_events_user_idx ON public.referral_events USING btree (user_id)

### Triggers

- none

### Policies

- `own events insert` (INSERT, roles={authenticated}) WITH CHECK (((auth.uid() = user_id) OR (user_id IS NULL)))
- `own events read` (SELECT, roles={authenticated}) USING (((auth.uid() = user_id) OR has_role(auth.uid(), 'admin'::app_role)))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## referral_fraud_signals

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| referral_id | uuid | NOT NULL | — |
| score | numeric(4,3) | NOT NULL | 0 |
| signals | jsonb | NOT NULL | '{}'::jsonb |
| reasons | text[] | NOT NULL | '{}'::text[] |
| needs_review | boolean | NOT NULL | false |
| resolved_by | uuid | NULL | — |
| resolved_at | timestamp with time zone | NULL | — |
| resolution | text | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `referral_fraud_signals_referral_id_fkey`: FOREIGN KEY (referral_id) REFERENCES referral_invites(id) ON DELETE CASCADE
- `referral_fraud_signals_resolved_by_fkey`: FOREIGN KEY (resolved_by) REFERENCES auth.users(id) ON DELETE SET NULL
- `referral_fraud_signals_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX referral_fraud_referral_idx ON public.referral_fraud_signals USING btree (referral_id)
- CREATE UNIQUE INDEX referral_fraud_signals_pkey ON public.referral_fraud_signals USING btree (id)

### Triggers

- none

### Policies

- `admin fraud read` (SELECT, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role))
- `admin fraud update` (UPDATE, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## referral_invites

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| inviter_id | uuid | NOT NULL | — |
| invited_email | text | NULL | — |
| invited_phone | text | NULL | — |
| referral_code | text | NOT NULL | — |
| signup_user_id | uuid | NULL | — |
| invite_status | text | NOT NULL | 'sent'::text |
| channel | text | NULL | — |
| meta | jsonb | NOT NULL | '{}'::jsonb |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |
| completed_at | timestamp with time zone | NULL | — |

### Constraints

- `referral_invites_inviter_id_fkey`: FOREIGN KEY (inviter_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `referral_invites_signup_user_id_fkey`: FOREIGN KEY (signup_user_id) REFERENCES auth.users(id) ON DELETE SET NULL
- `referral_invites_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX referral_invites_code_idx ON public.referral_invites USING btree (referral_code)
- CREATE INDEX referral_invites_inviter_idx ON public.referral_invites USING btree (inviter_id)
- CREATE UNIQUE INDEX referral_invites_pkey ON public.referral_invites USING btree (id)
- CREATE INDEX referral_invites_signup_idx ON public.referral_invites USING btree (signup_user_id)

### Triggers

- `trg_referral_invites_touch`: CREATE TRIGGER trg_referral_invites_touch BEFORE UPDATE ON public.referral_invites FOR EACH ROW EXECUTE FUNCTION referrals_touch_updated_at()

### Policies

- `own invites insert` (INSERT, roles={authenticated}) WITH CHECK (((auth.uid() = inviter_id) OR (auth.uid() = signup_user_id)))
- `own invites read` (SELECT, roles={authenticated}) USING (((auth.uid() = inviter_id) OR (auth.uid() = signup_user_id) OR has_role(auth.uid(), 'admin'::app_role)))
- `own invites update` (UPDATE, roles={authenticated}) USING (((auth.uid() = inviter_id) OR has_role(auth.uid(), 'admin'::app_role))) WITH CHECK (((auth.uid() = inviter_id) OR has_role(auth.uid(), 'admin'::app_role)))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- referral_rewards.referral_id → referral_invites
- referral_events.referral_id → referral_invites
- referral_fraud_signals.referral_id → referral_invites
## referral_landing_events

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| referral_code | text | NOT NULL | — |
| event | text | NOT NULL | — |
| visitor_hash | text | NULL | — |
| ip_hash | text | NULL | — |
| utm_source | text | NULL | — |
| utm_medium | text | NULL | — |
| utm_campaign | text | NULL | — |
| metadata | jsonb | NOT NULL | '{}'::jsonb |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `referral_landing_events_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX idx_ref_land_code_time ON public.referral_landing_events USING btree (referral_code, created_at DESC)
- CREATE UNIQUE INDEX referral_landing_events_pkey ON public.referral_landing_events USING btree (id)

### Triggers

- none

### Policies

- `owners see own landing events` (SELECT, roles={authenticated}) USING ((EXISTS ( SELECT 1
   FROM referral_codes rc
  WHERE ((rc.code = referral_landing_events.referral_code) AND (rc.user_id = auth.uid())))))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## referral_progress

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| user_id | uuid | NOT NULL | — |
| sent | integer | NOT NULL | 0 |
| signed_up | integer | NOT NULL | 0 |
| qualified | integer | NOT NULL | 0 |
| rewarded | integer | NOT NULL | 0 |
| premium_days_earned | integer | NOT NULL | 0 |
| ai_credits_earned | integer | NOT NULL | 0 |
| current_level | text | NOT NULL | 'explorer'::text |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `referral_progress_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `referral_progress_pkey`: PRIMARY KEY (user_id)

### Indexes

- CREATE UNIQUE INDEX referral_progress_pkey ON public.referral_progress USING btree (user_id)

### Triggers

- `trg_referral_progress_touch`: CREATE TRIGGER trg_referral_progress_touch BEFORE UPDATE ON public.referral_progress FOR EACH ROW EXECUTE FUNCTION referrals_touch_updated_at()

### Policies

- `own progress read` (SELECT, roles={authenticated}) USING (((auth.uid() = user_id) OR has_role(auth.uid(), 'admin'::app_role)))
- `own progress update` (UPDATE, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))
- `own progress upsert` (INSERT, roles={authenticated}) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## referral_rewards

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| referral_id | uuid | NULL | — |
| user_id | uuid | NOT NULL | — |
| reward_type | text | NOT NULL | — |
| reward_value | jsonb | NOT NULL | '{}'::jsonb |
| status | text | NOT NULL | 'granted'::text |
| granted_at | timestamp with time zone | NOT NULL | now() |
| expires_at | timestamp with time zone | NULL | — |
| meta | jsonb | NOT NULL | '{}'::jsonb |

### Constraints

- `referral_rewards_referral_id_fkey`: FOREIGN KEY (referral_id) REFERENCES referral_invites(id) ON DELETE SET NULL
- `referral_rewards_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `referral_rewards_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX referral_rewards_pkey ON public.referral_rewards USING btree (id)
- CREATE INDEX referral_rewards_user_idx ON public.referral_rewards USING btree (user_id)

### Triggers

- none

### Policies

- `own rewards read` (SELECT, roles={authenticated}) USING (((auth.uid() = user_id) OR has_role(auth.uid(), 'admin'::app_role)))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## referral_share_events

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| referral_code | text | NOT NULL | — |
| channel | text | NOT NULL | — |
| occurred_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `referral_share_events_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `referral_share_events_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX idx_ref_share_user_time ON public.referral_share_events USING btree (user_id, occurred_at DESC)
- CREATE UNIQUE INDEX referral_share_events_pkey ON public.referral_share_events USING btree (id)

### Triggers

- none

### Policies

- `own share events` (ALL, roles={authenticated}) USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## reward_catalog

- RLS: ENABLED | Rows (live est.): 8

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| key | text | NOT NULL | — |
| name | text | NOT NULL | — |
| description | text | NULL | — |
| type | text | NOT NULL | — |
| value | jsonb | NOT NULL | '{}'::jsonb |
| active | boolean | NOT NULL | true |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `reward_catalog_pkey`: PRIMARY KEY (id)
- `reward_catalog_key_key`: UNIQUE (key)

### Indexes

- CREATE UNIQUE INDEX reward_catalog_key_key ON public.reward_catalog USING btree (key)
- CREATE UNIQUE INDEX reward_catalog_pkey ON public.reward_catalog USING btree (id)

### Triggers

- `trg_reward_catalog_touch`: CREATE TRIGGER trg_reward_catalog_touch BEFORE UPDATE ON public.reward_catalog FOR EACH ROW EXECUTE FUNCTION referrals_touch_updated_at()

### Policies

- `reward catalog admin write` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `reward catalog read` (SELECT, roles={authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## role_audit_log

- RLS: ENABLED | Rows (live est.): 1

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| actor_id | uuid | NULL | — |
| target_id | uuid | NOT NULL | — |
| target_email | text | NULL | — |
| action | text | NOT NULL | — |
| role | app_role | NOT NULL | — |
| previous_role | app_role | NULL | — |
| reason | text | NULL | — |
| ip | text | NULL | — |
| user_agent | text | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |
| previous_hash | text | NULL | — |
| entry_hash | text | NULL | — |
| chain_seq | bigint | NOT NULL | nextval('role_audit_log_chain_seq_seq'::regclass) |

### Constraints

- `role_audit_log_action_check`: CHECK ((action = ANY (ARRAY['grant'::text, 'revoke'::text, 'invite_create'::text, 'invite_revoke'::text, 'invite_accept'::text, 'session_revoke'::text, 'all_sessions_revoke'::text, 'force_password_reset'::text, 'mfa_enrolled'::text, 'mfa_removed'::text, 'step_up'::text, 'bootstrap'::text])))
- `role_audit_log_actor_id_fkey`: FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE SET NULL
- `role_audit_log_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX role_audit_log_pkey ON public.role_audit_log USING btree (id)

### Triggers

- `role_audit_log_no_update`: CREATE TRIGGER role_audit_log_no_update BEFORE DELETE OR UPDATE ON public.role_audit_log FOR EACH ROW EXECUTE FUNCTION role_audit_log_readonly()
- `role_audit_log_seal_trg`: CREATE TRIGGER role_audit_log_seal_trg BEFORE INSERT ON public.role_audit_log FOR EACH ROW EXECUTE FUNCTION role_audit_log_seal()

### Policies

- `audit_read_admin` (SELECT, roles={authenticated}) USING ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role)))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## smart_flashcard_reviews

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| flashcard_id | uuid | NOT NULL | — |
| ease | real | NOT NULL | 2.5 |
| interval_days | integer | NOT NULL | 1 |
| repetitions | integer | NOT NULL | 0 |
| due_at | timestamp with time zone | NOT NULL | now() |
| last_rating | integer | NULL | — |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `smart_flashcard_reviews_flashcard_id_fkey`: FOREIGN KEY (flashcard_id) REFERENCES flashcards(id) ON DELETE CASCADE
- `smart_flashcard_reviews_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `smart_flashcard_reviews_pkey`: PRIMARY KEY (id)
- `smart_flashcard_reviews_user_id_flashcard_id_key`: UNIQUE (user_id, flashcard_id)

### Indexes

- CREATE UNIQUE INDEX smart_flashcard_reviews_pkey ON public.smart_flashcard_reviews USING btree (id)
- CREATE UNIQUE INDEX smart_flashcard_reviews_user_id_flashcard_id_key ON public.smart_flashcard_reviews USING btree (user_id, flashcard_id)

### Triggers

- `trg_sfr_updated`: CREATE TRIGGER trg_sfr_updated BEFORE UPDATE ON public.smart_flashcard_reviews FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `Users manage own reviews` (ALL, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## student_ambassador_levels

- RLS: ENABLED | Rows (live est.): 6

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| key | text | NOT NULL | — |
| name | text | NOT NULL | — |
| min_referrals | integer | NOT NULL | 0 |
| color | text | NULL | — |
| icon | text | NULL | — |
| perks | jsonb | NOT NULL | '[]'::jsonb |
| unlockables | jsonb | NOT NULL | '[]'::jsonb |
| certificate_eligible | boolean | NOT NULL | false |
| early_access | boolean | NOT NULL | false |
| sort_order | integer | NOT NULL | 0 |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `student_ambassador_levels_pkey`: PRIMARY KEY (id)
- `student_ambassador_levels_key_key`: UNIQUE (key)

### Indexes

- CREATE UNIQUE INDEX student_ambassador_levels_key_key ON public.student_ambassador_levels USING btree (key)
- CREATE UNIQUE INDEX student_ambassador_levels_pkey ON public.student_ambassador_levels USING btree (id)

### Triggers

- `trg_levels_touch`: CREATE TRIGGER trg_levels_touch BEFORE UPDATE ON public.student_ambassador_levels FOR EACH ROW EXECUTE FUNCTION referrals_touch_updated_at()

### Policies

- `levels admin write` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `levels read` (SELECT, roles={authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## student_profile

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| user_id | uuid | NOT NULL | — |
| learning_style | text | NULL | — |
| weak_subjects | jsonb | NOT NULL | '[]'::jsonb |
| weak_chapters | jsonb | NOT NULL | '[]'::jsonb |
| weak_topics | jsonb | NOT NULL | '[]'::jsonb |
| weak_concepts | jsonb | NOT NULL | '[]'::jsonb |
| strong_topics | jsonb | NOT NULL | '[]'::jsonb |
| strong_concepts | jsonb | NOT NULL | '[]'::jsonb |
| mastered_concepts | jsonb | NOT NULL | '[]'::jsonb |
| confidence_trends | jsonb | NOT NULL | '{}'::jsonb |
| speed_trends | jsonb | NOT NULL | '{}'::jsonb |
| pacing_profile | jsonb | NOT NULL | '{}'::jsonb |
| readiness | jsonb | NOT NULL | '{}'::jsonb |
| preferred_difficulty | text | NULL | — |
| study_streak_days | integer | NOT NULL | 0 |
| learning_velocity | numeric | NULL | — |
| retention_score | numeric | NULL | — |
| revision_health | numeric | NULL | — |
| exam_readiness | numeric | NULL | — |
| profile_version | integer | NOT NULL | 1 |
| events_processed | integer | NOT NULL | 0 |
| last_event_at | timestamp with time zone | NULL | — |
| last_updated | timestamp with time zone | NOT NULL | now() |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `student_profile_pkey`: PRIMARY KEY (user_id)

### Indexes

- CREATE UNIQUE INDEX student_profile_pkey ON public.student_profile USING btree (user_id)

### Triggers

- none

### Policies

- `own profile` (ALL, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## study_notes

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| chapter_id | uuid | NULL | — |
| subject_id | uuid | NULL | — |
| title | text | NOT NULL | — |
| content | text | NOT NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `study_notes_chapter_id_fkey`: FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE
- `study_notes_subject_id_fkey`: FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
- `study_notes_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX idx_study_notes_chapter ON public.study_notes USING btree (chapter_id)
- CREATE INDEX idx_study_notes_subject ON public.study_notes USING btree (subject_id)
- CREATE UNIQUE INDEX study_notes_pkey ON public.study_notes USING btree (id)

### Triggers

- `trg_notes_updated`: CREATE TRIGGER trg_notes_updated BEFORE UPDATE ON public.study_notes FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `notes_admin_write` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `notes_public_read` (SELECT, roles={anon,authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## study_plan_items

- RLS: ENABLED | Rows (live est.): 682

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| plan_id | uuid | NOT NULL | — |
| user_id | uuid | NOT NULL | — |
| scheduled_date | date | NOT NULL | — |
| title | text | NOT NULL | — |
| description | text | NULL | — |
| item_type | text | NOT NULL | 'study'::text |
| duration_minutes | integer | NOT NULL | 30 |
| completed | boolean | NOT NULL | false |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `study_plan_items_plan_id_fkey`: FOREIGN KEY (plan_id) REFERENCES study_plans(id) ON DELETE CASCADE
- `study_plan_items_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `study_plan_items_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX idx_study_plan_items_plan ON public.study_plan_items USING btree (plan_id)
- CREATE INDEX idx_study_plan_items_user ON public.study_plan_items USING btree (user_id)
- CREATE UNIQUE INDEX study_plan_items_pkey ON public.study_plan_items USING btree (id)

### Triggers

- none

### Policies

- `Users manage own plan items` (ALL, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## study_plans

- RLS: ENABLED | Rows (live est.): 1

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| title | text | NOT NULL | — |
| goal | text | NULL | — |
| start_date | date | NOT NULL | CURRENT_DATE |
| end_date | date | NULL | — |
| minutes_per_day | integer | NOT NULL | 30 |
| status | text | NOT NULL | 'active'::text |
| ai_generated | boolean | NOT NULL | false |
| created_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `study_plans_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `study_plans_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX idx_study_plans_user ON public.study_plans USING btree (user_id, created_at DESC)
- CREATE UNIQUE INDEX study_plans_pkey ON public.study_plans USING btree (id)

### Triggers

- `trg_study_plans_updated`: CREATE TRIGGER trg_study_plans_updated BEFORE UPDATE ON public.study_plans FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `Users manage own plans` (ALL, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- study_plan_items.plan_id → study_plans
## subjects

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| category_id | uuid | NOT NULL | — |
| slug | text | NOT NULL | — |
| name | text | NOT NULL | — |
| description | text | NULL | — |
| icon | text | NULL | — |
| sort_order | integer | NOT NULL | 0 |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `subjects_category_id_fkey`: FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
- `subjects_pkey`: PRIMARY KEY (id)
- `subjects_category_id_slug_key`: UNIQUE (category_id, slug)

### Indexes

- CREATE UNIQUE INDEX subjects_category_id_slug_key ON public.subjects USING btree (category_id, slug)
- CREATE UNIQUE INDEX subjects_pkey ON public.subjects USING btree (id)

### Triggers

- none

### Policies

- `subjects_admin_write` (ALL, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role))
- `subjects_public_read` (SELECT, roles={anon,authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- chapters.subject_id → subjects
- study_notes.subject_id → subjects
- flashcards.subject_id → subjects
- quizzes.subject_id → subjects
- ai_tutor_sessions.subject_id → subjects
- nova_recommendations.subject_id → subjects
## user_achievements

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| achievement_id | uuid | NOT NULL | — |
| progress | integer | NOT NULL | 0 |
| completed_at | timestamp with time zone | NULL | — |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `user_achievements_achievement_id_fkey`: FOREIGN KEY (achievement_id) REFERENCES achievements(id) ON DELETE CASCADE
- `user_achievements_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `user_achievements_pkey`: PRIMARY KEY (id)
- `user_achievements_user_id_achievement_id_key`: UNIQUE (user_id, achievement_id)

### Indexes

- CREATE UNIQUE INDEX user_achievements_pkey ON public.user_achievements USING btree (id)
- CREATE UNIQUE INDEX user_achievements_user_id_achievement_id_key ON public.user_achievements USING btree (user_id, achievement_id)

### Triggers

- `trg_user_achievements_updated`: CREATE TRIGGER trg_user_achievements_updated BEFORE UPDATE ON public.user_achievements FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `Users read own achievements` (SELECT, roles={authenticated}) USING ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE
- authenticated: MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## user_badges

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| badge_id | uuid | NOT NULL | — |
| earned_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `user_badges_badge_id_fkey`: FOREIGN KEY (badge_id) REFERENCES badges(id) ON DELETE CASCADE
- `user_badges_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `user_badges_pkey`: PRIMARY KEY (id)
- `user_badges_user_id_badge_id_key`: UNIQUE (user_id, badge_id)

### Indexes

- CREATE UNIQUE INDEX user_badges_pkey ON public.user_badges USING btree (id)
- CREATE UNIQUE INDEX user_badges_user_id_badge_id_key ON public.user_badges USING btree (user_id, badge_id)

### Triggers

- none

### Policies

- `Users read own badges` (SELECT, roles={authenticated}) USING ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE
- authenticated: MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## user_concept_mastery

- RLS: ENABLED | Rows (live est.): 2

### Columns

| column | type | nullable | default |
|---|---|---|---|
| user_id | uuid | NOT NULL | — |
| concept_id | uuid | NOT NULL | — |
| mastery | numeric | NOT NULL | 0 |
| status | text | NOT NULL | 'not_started'::text |
| attempts | integer | NOT NULL | 0 |
| correct | integer | NOT NULL | 0 |
| last_practiced_at | timestamp with time zone | NULL | — |
| updated_at | timestamp with time zone | NOT NULL | now() |
| recent_accuracy | numeric | NULL | — |
| recent_attempts | integer | NOT NULL | 0 |
| avg_time_seconds | numeric | NULL | — |
| confidence | numeric | NOT NULL | 0 |

### Constraints

- `user_concept_mastery_mastery_check`: CHECK (((mastery >= (0)::numeric) AND (mastery <= (1)::numeric)))
- `user_concept_mastery_status_check`: CHECK ((status = ANY (ARRAY['not_started'::text, 'learning'::text, 'practicing'::text, 'improving'::text, 'good'::text, 'mastered'::text, 'needs_revision'::text, 'weak'::text])))
- `user_concept_mastery_concept_id_fkey`: FOREIGN KEY (concept_id) REFERENCES concepts(id) ON DELETE CASCADE
- `user_concept_mastery_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `user_concept_mastery_pkey`: PRIMARY KEY (user_id, concept_id)

### Indexes

- CREATE INDEX ucm_status_idx ON public.user_concept_mastery USING btree (user_id, status)
- CREATE INDEX ucm_user_idx ON public.user_concept_mastery USING btree (user_id)
- CREATE UNIQUE INDEX user_concept_mastery_pkey ON public.user_concept_mastery USING btree (user_id, concept_id)

### Triggers

- none

### Policies

- `delete own mastery` (DELETE, roles={authenticated}) USING ((auth.uid() = user_id))
- `insert own mastery` (INSERT, roles={authenticated}) WITH CHECK ((auth.uid() = user_id))
- `read own mastery` (SELECT, roles={authenticated}) USING ((auth.uid() = user_id))
- `update own mastery` (UPDATE, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## user_daily_ai_challenges

- RLS: ENABLED | Rows (live est.): 429

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| challenge_date | date | NOT NULL | — |
| challenge_type | text | NOT NULL | — |
| title | text | NOT NULL | — |
| description | text | NULL | — |
| target_value | integer | NOT NULL | 1 |
| xp_reward | integer | NOT NULL | 20 |
| progress | integer | NOT NULL | 0 |
| completed_at | timestamp with time zone | NULL | — |
| metadata | jsonb | NOT NULL | '{}'::jsonb |
| updated_at | timestamp with time zone | NOT NULL | now() |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `user_daily_ai_challenges_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `user_daily_ai_challenges_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX user_daily_ai_challenges_pkey ON public.user_daily_ai_challenges USING btree (id)
- CREATE INDEX user_daily_ai_challenges_user_date_idx ON public.user_daily_ai_challenges USING btree (user_id, challenge_date DESC)

### Triggers

- `trg_user_daily_ai_challenges_updated_at`: CREATE TRIGGER trg_user_daily_ai_challenges_updated_at BEFORE UPDATE ON public.user_daily_ai_challenges FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `own ai challenges delete` (DELETE, roles={public}) USING ((auth.uid() = user_id))
- `own ai challenges insert` (INSERT, roles={public}) WITH CHECK ((auth.uid() = user_id))
- `own ai challenges select` (SELECT, roles={public}) USING ((auth.uid() = user_id))
- `own ai challenges update` (UPDATE, roles={public}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## user_daily_challenges

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| challenge_id | uuid | NOT NULL | — |
| progress | integer | NOT NULL | 0 |
| completed_at | timestamp with time zone | NULL | — |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `user_daily_challenges_challenge_id_fkey`: FOREIGN KEY (challenge_id) REFERENCES daily_challenges(id) ON DELETE CASCADE
- `user_daily_challenges_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `user_daily_challenges_pkey`: PRIMARY KEY (id)
- `user_daily_challenges_user_id_challenge_id_key`: UNIQUE (user_id, challenge_id)

### Indexes

- CREATE UNIQUE INDEX user_daily_challenges_pkey ON public.user_daily_challenges USING btree (id)
- CREATE UNIQUE INDEX user_daily_challenges_user_id_challenge_id_key ON public.user_daily_challenges USING btree (user_id, challenge_id)

### Triggers

- `trg_udc_updated`: CREATE TRIGGER trg_udc_updated BEFORE UPDATE ON public.user_daily_challenges FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `Users manage own daily challenges` (ALL, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## user_exam_history

- RLS: ENABLED | Rows (live est.): 2

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| exam_id | uuid | NOT NULL | — |
| kind | text | NOT NULL | — |
| previous_id | uuid | NULL | — |
| changed_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `user_exam_history_kind_check`: CHECK ((kind = ANY (ARRAY['primary_set'::text, 'secondary_added'::text, 'removed'::text])))
- `user_exam_history_exam_id_fkey`: FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
- `user_exam_history_previous_id_fkey`: FOREIGN KEY (previous_id) REFERENCES exams(id) ON DELETE SET NULL
- `user_exam_history_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `user_exam_history_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX user_exam_history_pkey ON public.user_exam_history USING btree (id)
- CREATE INDEX user_exam_history_user_time_idx ON public.user_exam_history USING btree (user_id, changed_at DESC)

### Triggers

- none

### Policies

- `Users append own exam history` (INSERT, roles={authenticated}) WITH CHECK ((auth.uid() = user_id))
- `Users read own exam history` (SELECT, roles={authenticated}) USING ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## user_exam_secondary

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| user_id | uuid | NOT NULL | — |
| exam_id | uuid | NOT NULL | — |
| added_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `user_exam_secondary_exam_id_fkey`: FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
- `user_exam_secondary_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `user_exam_secondary_pkey`: PRIMARY KEY (user_id, exam_id)

### Indexes

- CREATE UNIQUE INDEX user_exam_secondary_pkey ON public.user_exam_secondary USING btree (user_id, exam_id)

### Triggers

- none

### Policies

- `Users add own secondary exams` (INSERT, roles={authenticated}) WITH CHECK ((auth.uid() = user_id))
- `Users read own secondary exams` (SELECT, roles={authenticated}) USING ((auth.uid() = user_id))
- `Users remove own secondary exams` (DELETE, roles={authenticated}) USING ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## user_exam_selection

- RLS: ENABLED | Rows (live est.): 2

### Columns

| column | type | nullable | default |
|---|---|---|---|
| user_id | uuid | NOT NULL | — |
| exam_id | uuid | NOT NULL | — |
| selected_at | timestamp with time zone | NOT NULL | now() |
| updated_at | timestamp with time zone | NOT NULL | now() |
| target_year | integer | NULL | — |
| target_date | date | NULL | — |
| daily_hours | numeric(4,1) | NULL | — |
| preferred_language | text | NULL | — |
| current_phase | text | NULL | — |
| preparation_level | text | NULL | — |
| learning_style | text | NULL | — |
| strategy_key | text | NULL | — |
| current_subject_id | uuid | NULL | — |
| current_chapter_id | uuid | NULL | — |
| current_topic_id | uuid | NULL | — |

### Constraints

- `user_exam_selection_current_chapter_id_fkey`: FOREIGN KEY (current_chapter_id) REFERENCES exam_chapters(id) ON DELETE SET NULL
- `user_exam_selection_current_subject_id_fkey`: FOREIGN KEY (current_subject_id) REFERENCES exam_subjects(id) ON DELETE SET NULL
- `user_exam_selection_current_topic_id_fkey`: FOREIGN KEY (current_topic_id) REFERENCES exam_topics(id) ON DELETE SET NULL
- `user_exam_selection_exam_id_fkey`: FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
- `user_exam_selection_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `user_exam_selection_pkey`: PRIMARY KEY (user_id)

### Indexes

- CREATE UNIQUE INDEX user_exam_selection_pkey ON public.user_exam_selection USING btree (user_id)

### Triggers

- `user_exam_selection_touch_updated_at`: CREATE TRIGGER user_exam_selection_touch_updated_at BEFORE UPDATE ON public.user_exam_selection FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `Users delete own exam selection` (DELETE, roles={authenticated}) USING ((auth.uid() = user_id))
- `Users read own exam selection` (SELECT, roles={authenticated}) USING ((auth.uid() = user_id))
- `Users update own exam selection` (UPDATE, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))
- `Users write own exam selection` (INSERT, roles={authenticated}) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## user_kv_store

- RLS: ENABLED | Rows (live est.): 967

### Columns

| column | type | nullable | default |
|---|---|---|---|
| user_id | uuid | NOT NULL | — |
| namespace | text | NOT NULL | — |
| key | text | NOT NULL | — |
| value | jsonb | NOT NULL | — |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `user_kv_store_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `user_kv_store_pkey`: PRIMARY KEY (user_id, namespace, key)

### Indexes

- CREATE INDEX user_kv_store_ns_idx ON public.user_kv_store USING btree (user_id, namespace)
- CREATE UNIQUE INDEX user_kv_store_pkey ON public.user_kv_store USING btree (user_id, namespace, key)

### Triggers

- `user_kv_store_touch`: CREATE TRIGGER user_kv_store_touch BEFORE UPDATE ON public.user_kv_store FOR EACH ROW EXECUTE FUNCTION user_kv_store_touch()

### Policies

- `kv_owner_all` (ALL, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## user_roles

- RLS: ENABLED | Rows (live est.): 3

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| role | app_role | NOT NULL | — |

### Constraints

- `user_roles_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `user_roles_pkey`: PRIMARY KEY (id)
- `user_roles_user_id_role_key`: UNIQUE (user_id, role)

### Indexes

- CREATE UNIQUE INDEX user_roles_pkey ON public.user_roles USING btree (id)
- CREATE UNIQUE INDEX user_roles_user_id_role_key ON public.user_roles USING btree (user_id, role)

### Triggers

- `user_roles_super_admin_floor`: CREATE TRIGGER user_roles_super_admin_floor BEFORE DELETE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION prevent_last_super_admin_removal()

### Policies

- `user_roles_select_own` (SELECT, roles={authenticated}) USING ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## user_streaks

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| user_id | uuid | NOT NULL | — |
| current_streak | integer | NOT NULL | 0 |
| longest_streak | integer | NOT NULL | 0 |
| last_active_date | date | NULL | — |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `user_streaks_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `user_streaks_pkey`: PRIMARY KEY (user_id)

### Indexes

- CREATE UNIQUE INDEX user_streaks_pkey ON public.user_streaks USING btree (user_id)

### Triggers

- none

### Policies

- `streaks_own` (ALL, roles={authenticated}) USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## user_xp

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| user_id | uuid | NOT NULL | — |
| total_xp | integer | NOT NULL | 0 |
| level | integer | NOT NULL | 1 |
| updated_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `user_xp_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `user_xp_pkey`: PRIMARY KEY (user_id)

### Indexes

- CREATE UNIQUE INDEX user_xp_pkey ON public.user_xp USING btree (user_id)

### Triggers

- `trg_user_xp_updated`: CREATE TRIGGER trg_user_xp_updated BEFORE UPDATE ON public.user_xp FOR EACH ROW EXECUTE FUNCTION touch_updated_at()

### Policies

- `Users read all xp for leaderboard` (SELECT, roles={authenticated}) USING (true)

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## worker_metrics

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| worker_name | text | NOT NULL | — |
| job_id | uuid | NULL | — |
| outcome | text | NOT NULL | — |
| failure_category | text | NULL | — |
| queue_wait_ms | integer | NULL | — |
| execution_ms | integer | NULL | — |
| heartbeat_count | integer | NULL | — |
| retry_count | integer | NULL | — |
| meta | jsonb | NULL | — |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `worker_metrics_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE UNIQUE INDEX worker_metrics_pkey ON public.worker_metrics USING btree (id)
- CREATE INDEX worker_metrics_worker_created_idx ON public.worker_metrics USING btree (worker_name, created_at DESC)

### Triggers

- none

### Policies

- `admins can read worker metrics` (SELECT, roles={authenticated}) USING (has_role(auth.uid(), 'admin'::app_role))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none
## xp_events

- RLS: ENABLED | Rows (live est.): 0

### Columns

| column | type | nullable | default |
|---|---|---|---|
| id | uuid | NOT NULL | gen_random_uuid() |
| user_id | uuid | NOT NULL | — |
| amount | integer | NOT NULL | — |
| reason | text | NOT NULL | — |
| metadata | jsonb | NULL | '{}'::jsonb |
| created_at | timestamp with time zone | NOT NULL | now() |

### Constraints

- `xp_events_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `xp_events_pkey`: PRIMARY KEY (id)

### Indexes

- CREATE INDEX idx_xp_events_created ON public.xp_events USING btree (created_at DESC)
- CREATE INDEX idx_xp_events_user_time ON public.xp_events USING btree (user_id, created_at DESC)
- CREATE UNIQUE INDEX xp_events_pkey ON public.xp_events USING btree (id)

### Triggers

- none

### Policies

- `Users read own xp events` (SELECT, roles={authenticated}) USING ((auth.uid() = user_id))

### Grants

- postgres: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- anon: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- authenticated: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- service_role: DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
- sandbox_exec: INSERT, SELECT

### Referenced by

- none

