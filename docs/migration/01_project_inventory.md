# 01 — Project Inventory

Generated 2026-07-26. Documentation only — no code, schema or data was modified.

## Project overview

**Anusandhan** — an AI learning companion for Indian competitive-exam preparation
(UPSC / SSC / state exams). The product is a single "Learning OS" organised into five
workspaces: **HOME**, **CLASSROOM**, **EXAM HUB**, **ASK RAMAN**, **PROFILE**, plus a full
**ADMIN** console. Core surfaces: Dashboard, Classroom Reader, Notes/AI Notebook,
Flashcards (SM-2), Mind Maps, Quizzes, Mock Tests, PYQ practice, Knowledge Graph,
Gamification (XP/streaks/quests), Referrals/Beta program, and the "Raman" AI mentor that
follows the student across every surface.

## Tech stack

| Layer | Technology |
|---|---|
| Framework | TanStack Start v1 (React 19, SSR + server functions) |
| Router | TanStack Router (file-based, `src/routes`, generated `src/routeTree.gen.ts`) |
| Build | Vite 7, Bun (`bun.lock`), TypeScript |
| Styling | Tailwind CSS v4 via `@tailwindcss/vite` + `src/styles.css`, shadcn/ui + Radix primitives |
| Data | TanStack Query v5 |
| Backend | Supabase (Postgres + Auth + Storage + Realtime + pg_cron + pg_net) |
| Deploy target | Cloudflare Workers-style edge runtime (Lovable hosting) |
| Motion/3D | framer-motion, @react-three/fiber, @react-three/drei |
| Docs/vis | @xyflow/react, mermaid, recharts, katex, highlight.js, react-markdown |
| Files | pdfjs-dist, react-pdf, jspdf, html2canvas, fflate, qrcode |
| MCP | @lovable.dev/mcp-js, @lovable.dev/cloud-auth-js |

## Folder structure

```text
src/
  routes/            175 files — file-based routes (UI + HTTP handlers)
    _authenticated/  139 protected route IDs (managed gate in _authenticated/route.tsx)
    api/ai/*         AI HTTP endpoints
    api/public/*     unauthenticated webhook/cron endpoints
    [.mcp]/, mcp.ts, [.well-known]/  MCP server surface
  components/        ~60 feature-scoped component folders (classroom, raman, dashboard, ...)
  features/          notes, learning-hub, infographics (feature verticals)
  lib/               ~200 domain modules: rc3/, rc6/, raman-*/, mind-maps/, flashcards/,
                     session/, study-workspace/, kg/, spaced-repetition/, reliability/,
                     unified-intelligence/, first-run/, persistence/, motion/, dev/
                     plus 78 *.functions.ts server-function modules
  server/            server-only helpers (*.server.ts)
    ai/              provider layer: gemini, openai, gateway, tokenrouter, nararouter,
                     routing, resilience, recovery, rate-limit, prompts, raman-* context
    exam-hub/        notification ingestion sources + registry
  integrations/      supabase clients, ai, analytics, auth, storage, payments, referrals,
                     notifications, monitoring, feature-flags, jobs, embeddings, ocr, vector
  hooks/, contexts/, devtools/, assets/
supabase/
  config.toml        project_id only
  migrations/        87 SQL migrations (historical record)
  functions/         EMPTY — no Supabase Edge Functions
docs/                architecture/RC docs; docs/migration/ = this bundle
tests/               vitest suites (contracts, e2e, chaos, golden, security, perf)
scripts/             maintenance scripts
```

## Runtime architecture

1. **Browser** renders React 19 through TanStack Router; TanStack Query owns caching.
2. **SSR / edge worker** runs `src/server.ts` + `src/start.ts`. `start.ts` registers
   client-side `functionMiddleware` that attaches the Supabase bearer token to every
   server-function call.
3. **Server functions** (`createServerFn`, 78 modules named `*.functions.ts`) hold all
   app-internal business logic. Auth-scoped ones use `requireSupabaseAuth`, which injects
   an RLS-scoped Supabase client.
4. **HTTP routes** (`src/routes/api/**`) serve AI streaming, health, and webhook/cron hooks.
5. **Database** enforces authorization through RLS on all 162 tables; `public.has_role()`
   (SECURITY DEFINER) is the central role check.
6. **pg_cron + pg_net** call back into `/api/public/hooks/*` on a schedule — the database
   is the scheduler, the app is the worker.

## Routing architecture

- 172 route IDs total: **139 authenticated**, **33 public**, of which **16 are HTTP/API**
  endpoints and 156 are UI routes.
- Protected subtree: `src/routes/_authenticated/route.tsx` (`ssr:false`, `beforeLoad`
  redirect to `/auth`). All child routes inherit the gate.
- Public UI: `/`, `/about`, `/contact`, `/pricing`, `/privacy`, `/terms`, `/categories`,
  `/categories/$slug`, `/exam-hub`, `/exam-hub/$examId`, `/leaderboard`, `/raman`,
  `/join/$referralCode`, `/auth`, `/auth-callback`, `/.lovable/oauth/consent`.
- Machine routes: `/sitemap.xml`, `/mcp`, `/.mcp/list-tools`, `/.mcp/invoke-tool/$tool`,
  `/.well-known/oauth-protected-resource`.
- `src/routeTree.gen.ts` is generated — never hand-edited.

## Authentication flow

- Supabase Auth (email/password + Google OAuth through the Lovable broker helper).
- Browser client: `src/integrations/supabase/client.ts` (publishable key, persisted session).
- Server: `src/integrations/supabase/auth-middleware.ts` (`requireSupabaseAuth`) validates
  the bearer token and yields `{ supabase, userId, claims }`.
- Admin/service-role client: `src/integrations/supabase/client.server.ts` (privileged only).
- Roles: `public.user_roles` + `app_role` enum (`admin, student, super_admin, moderator,
  editor, support`), checked via `public.has_role()`. Admin surfaces additionally use
  MFA/step-up/impersonation tables (`admin_mfa_status`, `admin_step_up_verifications`,
  `admin_impersonation_sessions`, `admin_known_devices`, `admin_security_events`,
  `role_audit_log`).
- Callback route `/auth-callback`; OAuth consent surface `/.lovable/oauth/consent`.

## Database usage

162 tables, all RLS-enabled. Functional clusters:

| Cluster | Representative tables |
|---|---|
| Identity & roles | profiles, user_roles, role_audit_log, student_profile |
| Admin console | admin_* (10 tables) |
| Content pipeline | content_sources, content_documents, content_extracted_items, content_ingestion_jobs, content_review_events |
| Documents / reader | pdf_documents, pdf_chunks, pdf_sections, pdf_reading_progress, pdf_search_history, pdf_selection_marks, reader_* |
| Knowledge graph | concepts, concept_edges, concept_memory, concept_exam_weights, document_concepts, document_knowledge, learning_objects, learning_edges, user_concept_mastery |
| AI study tools | ai_notes, ai_note_folders, ai_flashcards(+decks/folders/reviews), ai_generated_quizzes, ai_quiz_*, ai_tutor_*, ai_response_ratings |
| Raman mentor | raman_conversations, raman_messages, raman_artifacts, raman_user_memory, raman_priority_scores, raman_analytics_events, raman_rate_buckets, nova_* |
| Exams | exams, exam_categories, exam_subjects, exam_chapters, exam_topics, exam_intelligence, exam_cutoffs, exam_vacancies, exam_eligibility_rules, exam_notifications, exam_embeddings, exam_knowledge_graph, exam_roadmap_milestones, exam_architect_runs |
| PYQ | pyq_papers, pyq_questions, pyq_embeddings, pyq_clusters, pyq_question_clusters, pyq_concept_weights, pyq_practice_sessions, pyq_session_attempts, pyq_yearly_stats, pyq_flags, pyq_bookmarks |
| Mocks | mock_blueprints, mock_blueprint_versions, quizzes, questions, quiz_attempts, mistakes, answer_confidence |
| Learning telemetry | learning_events, learning_sessions, learner_stats, learning_insights, learning_assets, learning_classification* |
| Gamification | achievements, user_achievements, badges, user_badges, xp_events, user_xp, user_streaks, daily_challenges, user_daily_challenges, daily_missions, quest_*, celebration_events, leaderboard_snapshots, reward_catalog, certificates |
| Growth | referral_* (10 tables), beta_* (9 tables), student_ambassador_levels |
| Infrastructure | user_kv_store, agent_jobs, agent_job_events, worker_metrics, notification_ingestion_sources, notification_ingestion_runs, notification_preferences |

Plus 1 view (`learning_assets_unified`), 74 functions, 83 triggers, 284 policies, 442 indexes.

## AI providers

Configured in `src/server/ai/` behind a single `AIProvider` interface (`provider.server.ts`)
with routing (`routing.server.ts`), resilience/fallback (`resilience.server.ts`,
`recovery.server.ts`, `continuation.server.ts`, `repair.server.ts`) and rate limiting:

| Provider | Module | Key |
|---|---|---|
| Google Gemini | `gemini.server.ts` | `GEMINI_API_KEY` |
| Lovable AI Gateway | `gateway.server.ts` | `LOVABLE_API_KEY` |
| OpenAI-compatible | `openai.server.ts` | via gateway/router keys |
| TokenRouter | `tokenrouter.server.ts` | `TOKENROUTER_API_KEY`, `TOKENROUTER_MODEL` |
| NaraRouter | `nararouter.server.ts` | `NARAROUTER_API_KEY` |

Model defaults come from `models.config.ts` / `AI_DEFAULT_MODEL` / `AI_PROVIDER`.

## External APIs

- Supabase REST/Realtime/Storage/Auth.
- AI vendors above (HTTPS).
- Exam-notification ingestion sources (`src/server/exam-hub/ingestion/sources/`):
  UPSC site, SSC RSS, Employment News.
- MCP clients consuming `/mcp` and `/.mcp/*`.

## Storage buckets

`avatars`, `content-sources`, `tutor-uploads`, `database_export_25_07_26` — all private.
Details in `08_storage_inventory.md`.

## Edge Functions

**None.** `supabase/functions/` is empty; all backend logic is TanStack server
functions/routes. Nothing to port on the Edge Function side.

## Background jobs

- `agent_jobs` / `agent_job_events` queue drained by `/api/public/hooks/agent-runtime-tick`.
- `content_ingestion_jobs` drained by `/api/public/hooks/process-ingestion-jobs`.
- Referral attribution processed by `/api/public/hooks/referral-tick` and
  `/api/public/hooks/attribution-tick`.
- PYQ embedding reindex via `/api/public/hooks/pyq-reindex`.
- `worker_metrics` records worker health.

## Scheduled tasks (pg_cron, 6 jobs)

| Job | Schedule | Target |
|---|---|---|
| content-ingestion-worker | `* * * * *` | /api/public/hooks/process-ingestion-jobs |
| agent-runtime-tick | `* * * * *` | /api/public/hooks/agent-runtime-tick |
| exam-hub-ingest-notifications | `*/30 * * * *` | /api/public/hooks/ingest-notifications |
| ingest-notifications-30min | `*/30 * * * *` | /api/public/hooks/ingest-notifications (**duplicate**) |
| referral-tick-nightly | `15 2 * * *` | /api/public/hooks/referral-tick |
| pyq-nightly-reindex | `17 3 * * *` | /api/public/hooks/pyq-reindex |

Two jobs point at the **old** project host `project--dxwptzmxzkvpwiqafqso.lovable.app`;
four at `project--c4df46ac-...lovable.app`. Both must be re-pointed after migration.

## Feature flags

- DB: `admin_feature_flags` (7 rows), `beta_remote_config`, `beta_experiments` +
  `beta_experiment_assignments`, `beta_releases`.
- Code: `src/integrations/feature-flags/`, entitlements in
  `src/integrations/entitlements/` and `src/lib/entitlements.functions.ts`.

## Environment variables used

`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID`,
`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_ANON_KEY`,
`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `LOVABLE_API_KEY`,
`TOKENROUTER_API_KEY`, `TOKENROUTER_MODEL`, `NARAROUTER_API_KEY`, `AI_PROVIDER`,
`AI_DEFAULT_MODEL`, `CRON_WORKER_SECRET`, `APP_URL`, `PUBLIC_APP_URL`, `APP_VERSION`,
`DEPLOY_ENV`, `NODE_ENV`, `DEV`. Full table in `06_environment_checklist.md`.

## Third-party integrations

Supabase, Lovable AI Gateway, Google Gemini, TokenRouter, NaraRouter, Lovable MCP/cloud-auth
SDKs. Payments (`src/integrations/payments/`) and email (`src/integrations/email/`) exist as
**interfaces/stubs** — no Stripe/Paddle/Resend credential is referenced anywhere in the code.

## Build process

- `bun install` → `bun run dev` (Vite dev, port 8080) / `bun run build`.
- TanStack Router plugin regenerates `src/routeTree.gen.ts`.
- Tailwind v4 compiled through the Vite plugin.
- Tests: `bunx vitest run` over `tests/`.

## Deployment assumptions

- Edge/Worker runtime with `nodejs_compat`; no child processes, no native binaries.
- All npm packages fully bundled at build time.
- Stable hosts `project--<id>.lovable.app` and `project--<id>-dev.lovable.app` used by
  pg_cron; these change with the new project and must be updated.
- Secrets injected as env vars at request time — read `process.env.*` inside handlers only.
