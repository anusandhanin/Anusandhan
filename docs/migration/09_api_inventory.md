# 09 — API Inventory

## HTTP route handlers (16)

| Route | Methods | Auth | Purpose |
|---|---|---|---|
| `/api/ai/chat` | POST | Bearer (Supabase user) | Streaming AI chat (Raman / tutor) |
| `/api/ai/generate` | POST | Bearer | Structured generation (notes, flashcards, quizzes, mind maps, infographics) |
| `/api/ai/health` | GET | Bearer | Provider reachability + config report |
| `/api/ai/tokenrouter-test` | GET | Bearer | TokenRouter smoke test |
| `/api/public/health` | GET | none | DB + config health (publishable client) |
| `/api/public/hooks/process-ingestion-jobs` | POST, GET | `CRON_WORKER_SECRET` header | Drains `content_ingestion_jobs` |
| `/api/public/hooks/agent-runtime-tick` | POST, GET | `CRON_WORKER_SECRET` | Drains `agent_jobs`, writes `agent_job_events`, `worker_metrics` |
| `/api/public/hooks/ingest-notifications` | POST, GET | `CRON_WORKER_SECRET` | Runs exam-notification ingestion sources |
| `/api/public/hooks/referral-tick` | POST, GET | `CRON_WORKER_SECRET` | Referral reward/progress processing |
| `/api/public/hooks/attribution-tick` | POST, GET | `CRON_WORKER_SECRET` | Referral attribution rollups |
| `/api/public/hooks/pyq-reindex` | POST, GET | `CRON_WORKER_SECRET` | Rebuilds `pyq_embeddings` / clusters |
| `/sitemap.xml` | GET | none | SEO sitemap |
| `/mcp` | POST/GET | OAuth | MCP server entry |
| `/.mcp/list-tools` | GET | OAuth | MCP tool discovery |
| `/.mcp/invoke-tool/$tool` | POST | OAuth | MCP tool invocation |
| `/.well-known/oauth-protected-resource` | GET | none | OAuth resource metadata |

All `/api/public/*` routes bypass site auth by prefix and therefore verify the shared secret
inside the handler. Keep that invariant in the new project.

## Server functions

**78 `*.functions.ts` modules** under `src/lib/**` (client-safe paths), exporting
`createServerFn` handlers. Two flavours:

- **Authenticated** — `.middleware([requireSupabaseAuth])`, RLS-scoped `context.supabase`.
  Used for all user-owned reads/writes (notes, flashcards, plans, quizzes, mocks, PYQ,
  Raman conversations, referrals, gamification, admin ops).
- **Public** — no middleware, publishable-key client, used by public route loaders
  (`/exam-hub`, `/categories`, `/leaderboard`, landing content).

Invariants to preserve after migration:

1. `*.functions.ts` never live under `src/server/` (blocked from client bundles).
2. `@/integrations/supabase/client.server` is imported **only inside** handler bodies via
   `await import(...)`.
3. `src/start.ts` registers the client-side bearer-attaching `functionMiddleware`; without
   it every protected server function 401s.
4. Protected server functions are never called from a public route loader (SSR/prerender
   has no session).
5. `process.env.*` is read inside handlers, never at module scope.

## Route surface

172 route IDs — 139 authenticated, 33 public (16 of which are the HTTP endpoints above),
156 UI routes. The protected gate is `src/routes/_authenticated/route.tsx` (`ssr: false`).

## Realtime channels

Publication `supabase_realtime` covers `document_knowledge` and `pdf_documents`
(reader/ingestion live updates). Re-enable on the same tables if the schema is rebuilt.
