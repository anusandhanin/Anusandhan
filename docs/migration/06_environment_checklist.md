# 06 — Environment & Secrets Checklist

Every environment variable referenced anywhere in the repository. Values are **not** listed —
only names, purpose, scope and how to obtain them.

Rule reminders: browser code reads `import.meta.env.VITE_*`; server code reads
`process.env.*` **inside handlers only** (module-scope reads are `undefined` on the edge
runtime).

## Supabase (auto-injected by the platform when the project is connected)

| Variable | Scope | Purpose | Source |
|---|---|---|---|
| `VITE_SUPABASE_URL` | client | Browser Supabase client URL | auto |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | client | Browser publishable/anon key | auto |
| `VITE_SUPABASE_PROJECT_ID` | client | Project ref for helpers | auto |
| `SUPABASE_URL` | server | Server-side Supabase URL | auto |
| `SUPABASE_PUBLISHABLE_KEY` | server | Server publishable client | auto |
| `SUPABASE_ANON_KEY` | server | Legacy alias used by a few helpers | auto |
| `SUPABASE_SERVICE_ROLE_KEY` | server, secret | Admin client (`client.server.ts`) | auto |
| `SUPABASE_PROJECT_ID` | server | Project ref | auto |

These change with the new project. Never copy the old values.

## AI providers

| Variable | Scope | Required? | Purpose | Where to get it |
|---|---|---|---|---|
| `GEMINI_API_KEY` | server, secret | yes (primary) | Google Gemini generation/streaming/JSON | Google AI Studio |
| `LOVABLE_API_KEY` | server, secret | optional | Lovable AI Gateway fallback | platform-managed |
| `TOKENROUTER_API_KEY` | server, secret | optional | TokenRouter provider | tokenrouter.ai dashboard |
| `TOKENROUTER_MODEL` | server | optional | Model override for TokenRouter | config |
| `NARAROUTER_API_KEY` | server, secret | optional | NaraRouter provider | NaraRouter dashboard |
| `AI_PROVIDER` | server | optional | Forces a provider (`gemini` default) | config |
| `AI_DEFAULT_MODEL` | server | optional | Default model id | config |

At least one AI key must be present or every AI surface degrades to the error path.

## Jobs & scheduling

| Variable | Scope | Required? | Purpose |
|---|---|---|---|
| `CRON_WORKER_SECRET` | server, secret | yes if cron used | Shared secret checked by `/api/public/hooks/*` handlers. The same value must be embedded in the pg_cron HTTP headers. |

Generate a fresh random value for the new project (do not reuse the old one).

## App/runtime

| Variable | Scope | Purpose |
|---|---|---|
| `APP_URL` / `PUBLIC_APP_URL` | server | Absolute base URL for links, sitemap, OAuth redirects |
| `APP_VERSION` | both | Shown in diagnostics / changelog |
| `DEPLOY_ENV` | server | `preview` / `production` behaviour switches |
| `NODE_ENV`, `DEV`, `import.meta.env.PROD` | build | Standard build flags |

## Not currently configured (interfaces exist, no keys referenced)

Payments (`src/integrations/payments/`) and email (`src/integrations/email/`) are typed
stubs. **No** `STRIPE_*`, `PADDLE_*`, `RESEND_*` or SMTP variable appears in the codebase.
Nothing to migrate; add keys only if those features are activated later.

## Setup order in the new project

1. Connect the existing Supabase project → the 8 Supabase variables populate automatically.
2. Add `GEMINI_API_KEY` (and any optional router keys) before touching an AI surface.
3. Generate and add `CRON_WORKER_SECRET`, then create the pg_cron jobs with matching headers.
4. Set `APP_URL` / `PUBLIC_APP_URL` to the new stable host.
5. Confirm with `GET /api/public/health` and `GET /api/ai/health`.

## Verification snippets

```bash
# health of DB + config (public)
curl -s https://<new-host>/api/public/health | jq

# AI provider reachability (requires an authenticated bearer token)
curl -s https://<new-host>/api/ai/health -H "authorization: Bearer <token>" | jq
```

## Secret hygiene

- Never commit keys; use the platform secret store.
- Service-role key must never appear in client bundles or loader data.
- Rotate `CRON_WORKER_SECRET` and any AI key that was ever pasted into chat.
- The old project's anon key is embedded in existing pg_cron commands — the new jobs must
  use the new project's key.
