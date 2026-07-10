# Operations Runbook (P21.8)

This document consolidates operational procedures for the platform built
across P21.1–P21.8. All subsystems are Workers-compatible and additive —
no destructive operations run automatically.

## Production architecture

- **Runtime:** Cloudflare Workers via TanStack Start.
- **Backend:** Lovable Cloud (Supabase-managed Postgres + storage + auth).
- **AI:** Lovable AI Gateway (`LOVABLE_API_KEY`).
- **Observability:** in-memory rolling metrics and structured logs
  (`src/integrations/monitoring`, `src/integrations/logging`).
- **Retrieval / OCR / Payments / Notifications / Jobs / Feature flags:**
  provider-agnostic modules under `src/integrations/*`.
- **Admin control plane:** `src/integrations/admin` + `/admin/overview`.

## Deployment checklist

1. Run `bun test` — the P21.8 admin suite covers backups, secrets,
   maintenance, and admin aggregation.
2. Open **/admin/overview** and confirm:
   - Release readiness = READY
   - Health = healthy
   - Secrets = OK, no `missingRequired`
   - No pending migrations
3. Publish. Post-deploy, re-open **/admin/overview** in production and
   verify metrics start flowing.

## Backup strategy

Managed backups on Lovable Cloud cover the Postgres database automatically.
The `src/integrations/backups` layer adds visibility plus application-level
backups (vector index, config, prompts, feature flags).

- `getBackupPlan()` — current plan (frequency + retention).
- `verifySnapshot(snap)` / `markVerified(snap)` — metadata verification.
- `planRestore(snaps)` / `simulateRestore(snaps)` — non-destructive
  simulation with dependency ordering (`database → storage → config →
  vector → prompts → feature-flags`).
- `pruneExpired(snaps)` — filter snapshots past their retention window.

Restores are never destructive from the app; operators perform the
actual restore through platform tooling after reviewing the simulation.

## Recovery workflow

1. Identify the failing subsystem via **/admin/overview** health card.
2. Consult `getMaintenanceDiagnostics()` for concrete blockers.
3. Follow subsystem-specific runbook (see below).
4. Re-run readiness check.

Service restart order for a full recovery:
`database → storage → auth → cache → observability → jobs → notifications → app`.

## Monitoring guide

- Metrics: `getObservabilitySnapshot()` returns health + rolling metrics.
- Cost: `/admin/overview` cost card shows AI spend, providers, requests.
- Audit: `queryAudit({ ... })` — filter by actor, action, subsystem, time.

## Maintenance guide

Cleanup jobs are registered per subsystem:

- `stale-cache`, `orphan-metadata`, `storage-consistency`,
  `vector-consistency`, `usage-counters`.

Trigger via `runCleanupJob(id)` or `runAllCleanupJobs()`. All handlers are
safe to call idempotently.

## Secrets

`src/integrations/secrets` tracks required environment variables. Values
are **never** read into responses; only `configured` and `valid` flags are
returned. Rotate secrets through Lovable's secrets tools; record the
rotation with `recordRotation({ name, rotatedAt })` for audit history.

## Release checklist

- [ ] `bun test` green
- [ ] `validateSecrets().ok === true`
- [ ] `pendingMigrations().length === 0`
- [ ] `runAllHealthChecks().status !== "unavailable"`
- [ ] `computeReleaseReadiness({ ... }).ready === true`

## Troubleshooting

| Symptom | Where to look |
| --- | --- |
| Requests failing | `getMetricsSnapshot().totals.failures`, recent errors |
| AI cost spike | `/admin/overview` cost card, `snapshot.costs.perModel` |
| Missing secret | `validateSecrets().missingRequired` |
| Broken feature flag | `listFlags()` + `flagStats()` |
| Stuck job | `queueStats()`, `listDeadLetters()` |

## Extension points

Every subsystem exposes provider-agnostic interfaces. To add a concrete
provider (Stripe, Resend, S3, pgvector, etc.), implement the interface,
register the adapter at startup, and reuse the existing admin dashboards.
