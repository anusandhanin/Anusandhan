# 11 — Verification Checklist

Run in order. Stop and fix before continuing if a step fails.

## Database

- [ ] 162 tables, 1 view, 11 enums, 74 functions, 83 triggers, 284 policies present
- [ ] RLS enabled on all 162 public tables
- [ ] `public.has_role(auth.uid(),'admin')` returns true for the admin account
- [ ] Row-count parity for the 60 data-carrying tables
- [ ] `vector`, `pg_net`, `pg_cron`, `pgcrypto`, `uuid-ossp` extensions installed

## Auth

- [ ] Email/password sign-up and sign-in
- [ ] Google OAuth round-trip lands back on the new host with a session
- [ ] Hard refresh on an `_authenticated` route keeps the session (no redirect loop)
- [ ] Sign-out clears the session and protected routes redirect to `/auth`
- [ ] Non-admin user is denied `/admin` (`access-denied` route)

## Core surfaces

- [ ] `/` renders 200 (SSR, no loader exception)
- [ ] Dashboard shows mission + continue cards with real data
- [ ] Classroom Reader opens a PDF, tracks progress, saves position
- [ ] Notes: create, autosave, reopen
- [ ] Flashcards: review a card, SM-2 schedule updates in `ai_flashcard_reviews`
- [ ] Quiz: generate, attempt, results persist
- [ ] Mock test: start, submit, report renders
- [ ] PYQ practice session records attempts
- [ ] Mind map: generate and export
- [ ] Ask Raman: streamed answer, conversation persists, attachment upload works
- [ ] Exam Hub public pages render for signed-out visitors
- [ ] Leaderboard, referrals (`/join/$referralCode`) work

## API

- [ ] `GET /api/public/health` → ok
- [ ] `GET /api/ai/health` (bearer) → provider reachable
- [ ] `GET /api/ai/tokenrouter-test` (if used) → ok
- [ ] Each `/api/public/hooks/*` returns 401 without the secret and 200 with it
- [ ] `/sitemap.xml` renders
- [ ] `/mcp` + `/.mcp/list-tools` respond to an authorized client

## Storage

- [ ] Avatar upload/display
- [ ] Tutor upload + grounded answer
- [ ] Cross-user access denied

## Scheduled jobs

- [ ] 5 cron jobs registered against the new host
- [ ] No job still references the old project host or old anon key
- [ ] One manual invocation of each hook succeeds; `notification_ingestion_runs` /
      `agent_job_events` / `worker_metrics` receive rows

## Security

- [ ] Service-role key absent from the client bundle (`grep` the build output)
- [ ] User A cannot read User B's notes/flashcards/conversations
- [ ] Run the platform security linter; no new findings

## Performance / stability

- [ ] `bun run build` clean, zero TypeScript errors
- [ ] `bunx vitest run` passes
- [ ] No console errors on the dashboard, reader, or Raman surfaces
