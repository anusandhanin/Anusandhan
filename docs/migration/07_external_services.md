# 07 — External Services

Every third-party dependency the running application talks to, and what must be
re-provisioned or re-pointed in the new project.

## 1. Supabase (unchanged backend)

| Aspect | Detail |
|---|---|
| Services used | Postgres, Auth, Storage, Realtime, pg_cron, pg_net, pgvector |
| Clients | `src/integrations/supabase/client.ts` (browser), `client.server.ts` (service role), `auth-middleware.ts` (per-request user client) |
| Auth methods | Email/password, Google OAuth (via the Lovable broker helper) |
| Redirect URLs | Must add the **new** project hosts to the Supabase Auth allow-list: `https://<new-project>.lovable.app`, `https://<new-project>-dev.lovable.app`, and `http://localhost:8080` |
| Migration action | Reuse the same project; only URLs/keys in the new workspace change |

**Action:** update Auth → URL Configuration (Site URL + Redirect URLs) to the new host,
otherwise Google sign-in and magic links bounce.

## 2. Google Gemini

| Aspect | Detail |
|---|---|
| Module | `src/server/ai/gemini.server.ts` |
| Env | `GEMINI_API_KEY` |
| Used by | `/api/ai/chat`, `/api/ai/generate`, Ask Raman, notes/flashcard/quiz/mind-map generation, infographics, exam architect |
| Features | streaming, JSON-schema output, file/attachment input (PDF, images) |
| Migration action | Re-add the key as a secret. Key is project-agnostic; no allow-list changes. |

## 3. Lovable AI Gateway

| Aspect | Detail |
|---|---|
| Module | `src/server/ai/gateway.server.ts` |
| Env | `LOVABLE_API_KEY` (platform-managed) |
| Role | Fallback provider in the resilience chain |
| Migration action | Provisioned automatically by the new workspace; nothing to copy. |

## 4. TokenRouter

| Aspect | Detail |
|---|---|
| Module | `src/server/ai/tokenrouter.server.ts`; smoke endpoint `/api/ai/tokenrouter-test` |
| Env | `TOKENROUTER_API_KEY`, `TOKENROUTER_MODEL` |
| Protocol | OpenAI-compatible chat/completions over HTTPS |
| Role | Cost/latency router in the fallback chain |
| Migration action | Re-add key; verify with `GET /api/ai/tokenrouter-test`. |

## 5. NaraRouter

| Aspect | Detail |
|---|---|
| Module | `src/server/ai/nararouter.server.ts` |
| Env | `NARAROUTER_API_KEY` |
| Role | Secondary OpenAI-compatible router |
| Migration action | Optional; re-add key only if you want the extra fallback hop. |

## 6. Exam-notification ingestion sources (public web)

| Source | Module | Notes |
|---|---|---|
| UPSC | `src/server/exam-hub/ingestion/sources/upsc.ts` | HTML scrape of official notices |
| SSC | `src/server/exam-hub/ingestion/sources/ssc-rss.ts` | RSS feed |
| Employment News | `src/server/exam-hub/ingestion/sources/employment-news.ts` | HTML scrape |

Registered in `registry.ts`, invoked by `/api/public/hooks/ingest-notifications`, state in
`notification_ingestion_sources` (3 rows) and `notification_ingestion_runs`.
No credentials. Egress to these domains must be allowed from the edge runtime.

## 7. MCP (Model Context Protocol) surface

| Endpoint | Purpose |
|---|---|
| `/mcp` | MCP server entry |
| `/.mcp/list-tools` | Tool discovery |
| `/.mcp/invoke-tool/$tool` | Tool invocation |
| `/.well-known/oauth-protected-resource` | OAuth resource metadata |
| `/.lovable/oauth/consent` | Consent UI |

Packages: `@lovable.dev/mcp-js`, `@lovable.dev/cloud-auth-js`.
**Action:** any external MCP client has the old host hard-coded — re-issue the new URL and
re-authorize.

## 8. pg_cron → self (HTTP callbacks)

The database calls the app over HTTPS via `pg_net`. Six jobs, all pointing at
`/api/public/hooks/*` with an `apikey` header and the old project's host.
**Action:** unschedule all six, recreate with the new host, new anon key and new
`CRON_WORKER_SECRET`. Also drop the duplicate notification job
(`exam-hub-ingest-notifications` vs `ingest-notifications-30min` — keep one).

## 9. Not integrated (stubs only)

| Area | Status |
|---|---|
| Payments (Stripe/Paddle) | `src/integrations/payments/` defines plans/types/interfaces; no live keys, no webhooks |
| Email | `src/integrations/email/` is an interface; no provider configured |
| Analytics vendors | `src/integrations/analytics/` writes to internal tables only (`raman_analytics_events`, `learning_events`) |
| Push notifications | `notification_preferences` table exists; no vendor wired |

Nothing to migrate for these; they are safe to ignore until activated.

## Post-migration external checklist

- [ ] Supabase Auth redirect/site URLs updated to the new host
- [ ] Google OAuth provider still enabled on the Supabase project
- [ ] `GEMINI_API_KEY` set and `/api/ai/health` green
- [ ] TokenRouter/NaraRouter keys set (if used) and smoke endpoint green
- [ ] pg_cron jobs recreated against the new host + secret; duplicate removed
- [ ] MCP consumers re-pointed and re-authorized
- [ ] Ingestion egress verified (one manual `/api/public/hooks/ingest-notifications` run)
