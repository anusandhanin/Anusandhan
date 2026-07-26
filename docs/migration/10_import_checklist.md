# 10 — Import Checklist

Mechanical steps to stand up the new Lovable project against the **same** Supabase backend.

1. **Create the new project** and connect the existing Supabase project during setup
   (do not let a new backend be provisioned).
2. **Port the source code** — copy the repository contents except `node_modules`,
   `src/routeTree.gen.ts` (regenerated), and `.env`.
3. **Install & build**: `bun install`, then `bun run build` to confirm the route tree
   regenerates cleanly.
4. **Schema**: only if the target schema is empty, run `04_schema_export.sql` top to bottom
   (order documented in `03_dependency_graph.md`). If the schema already exists, skip and
   diff instead.
5. **Auth users**: import `auth.users` preserving UUIDs before any user-scoped data.
6. **Data**: load per `05_seed_strategy.md` (reference → profiles/roles → user data →
   optional telemetry), inside one transaction with `session_replication_role = replica`.
7. **Sequences**: `setval` on `role_audit_log_chain_seq_seq`; run `ANALYZE`.
8. **Storage**: verify the 4 buckets and 5 policies (`08_storage_inventory.md`).
9. **Realtime**: confirm `document_knowledge` and `pdf_documents` are in the publication.
10. **Secrets/env**: add every variable in `06_environment_checklist.md`; generate a fresh
    `CRON_WORKER_SECRET`.
11. **Supabase Auth URLs**: add the new project host + `-dev` host + `localhost:8080` to
    Site URL / Redirect URLs; confirm the Google provider is enabled.
12. **pg_cron**: unschedule the 6 old jobs, recreate 5 (drop the duplicate notification job)
    against the new host, new anon key, new worker secret.
13. **MCP consumers**: re-point to the new `/mcp` URL and re-authorize.
14. **Verify**: run `11_verification_checklist.md` end to end.
15. **Decommission** the old workspace only after verification passes.

Rollback: keep the old project running and its cron jobs paused-but-restorable until the new
one is verified. Since both share one database, run only **one** set of cron jobs at a time.
