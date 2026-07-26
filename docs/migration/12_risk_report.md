# 12 — Risk Report

Ranked by likelihood × impact.

## Critical

1. **pg_cron jobs hold hard-coded hosts, anon keys and secrets.** Two of six jobs still
   target `project--dxwptzmxzkvpwiqafqso.lovable.app`, four target the current host, all
   embed an `apikey` header. After migration they either 404, hit the *old* deployment, or
   double-process work. **Mitigation:** unschedule all six, recreate against the new host
   with the new key and a fresh `CRON_WORKER_SECRET`.
2. **Duplicate cron job.** `exam-hub-ingest-notifications` and `ingest-notifications-30min`
   run the same hook every 30 minutes. Keep exactly one.
3. **Both projects share one database.** During the overlap, two deployments can run cron
   and workers against the same `agent_jobs` / `content_ingestion_jobs` queues, causing
   double execution. **Mitigation:** only one project may have cron enabled at a time.
4. **Auth user import must preserve UUIDs.** Nearly every table keys off `auth.users.id`;
   re-generated IDs would orphan all 2,650 rows. **Mitigation:** import users first with
   original IDs and verify FK integrity before loading user data.

## High

5. **Grants are as important as RLS.** A schema rebuild without the `GRANT` statements
   yields permission errors even though policies exist. `04_schema_export.sql` includes
   them — do not cherry-pick.
6. **`public.has_role()` ordering.** ~80 RLS policies and one storage policy call it. A
   rebuild that creates policies before functions fails mid-script and leaves the schema
   half-applied. Run the export file in order, in one transaction where possible.
7. **Supabase Auth redirect URLs.** Forgetting the new host breaks Google OAuth and email
   links with no code-level symptom.
8. **Client/server import boundary.** `client.server.ts` must stay behind
   `await import()` inside handlers and `*.functions.ts` must not move under `src/server/`.
   A careless copy reorganisation turns into a build failure that is hard to trace.
9. **Missing AI keys degrade silently.** With no `GEMINI_API_KEY`, generation endpoints fall
   through the resilience chain and surface generic errors. Verify `/api/ai/health` early.

## Medium

10. **Trigger cascades during data import.** XP, streak and `updated_at` triggers fire on
    historical inserts, corrupting gamification totals. Load with
    `session_replication_role = replica`.
11. **pgvector index rebuild cost.** `exam_embeddings` / `pyq_embeddings` indexes must be
    created after data load for correct statistics; on empty tables this is trivial today.
12. **Sequence drift.** `role_audit_log_chain_seq_seq` needs a `setval` or the audit chain
    breaks on the next admin action.
13. **MCP consumers** hold the old URL and OAuth grant; external automations break silently.
14. **Realtime publication** is easy to forget; the reader stops receiving live document
    updates with no error.
15. **`database_export_25_07_26` bucket** contains a full database snapshot — a standing
    data-exposure risk. Delete after verification.

## Low

16. **Telemetry tables (`learning_events`, `daily_missions`, `raman_analytics_events`)** are
    optional; skipping them loses history but nothing functional.
17. **102 empty tables** carry no data risk, only schema-fidelity risk.
18. **Payments/email stubs** may mislead a reader into hunting for keys that do not exist.
19. **`admin_feature_flags` (7 rows)** may enable experimental surfaces in the new project;
    review values before copying.

## Rollback plan

The old project stays live and unmodified until verification passes. Because the database is
shared, rollback = re-enable cron on the old project, disable it on the new one, and keep
serving from the old host. Take a fresh database backup immediately before any data load.
