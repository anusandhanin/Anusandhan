# Anusandhan MCP — v1.0 RC (Production Hardening)

Additive release. All existing tools, routes, RLS policies, OAuth flow and
orchestration remain unchanged.

## What's new

### Platform tools
- `health_check` — server status, manifest version, OAuth state, DB latency, cache/breaker state, uptime.
- `system_statistics` — RLS-scoped MCP call telemetry over a rolling window (calls by tool, workflows executed, runtime stats).
- `tool_catalog` — every tool grouped by category with stability, version, latency hints, read/write flag; optional filter by category.
- `workflow_docs` — description, execution graph, expected duration and outputs for every named workflow.

### Reliability primitives (in `src/lib/mcp/tools/_shared.ts`)
- `withTimeout`, `withRetry` — bounded latency + exponential backoff.
- `dedupe` — in-flight de-duplication of identical concurrent calls.
- `breakerAllow` / `breakerRecord` — per-key circuit breaker.
- `idempotent` — TTL-scoped idempotency wrapper for write operations.
- `runtimeStats` — snapshot exposed by `health_check` / `system_statistics`.

### Metadata registry (`src/lib/mcp/tools/_metadata.ts`)
- `TOOL_METADATA` — category, stability (`stable | beta | experimental | deprecated`), version, `introducedIn`, latency hint, streaming/writes flags, related tools.
- `WORKFLOW_DOCS` — canonical documentation for the 10 orchestrated workflows.

## Categories

Discovery, Orchestration, Learning, Revision, Analytics, KnowledgeGraph, Raman,
Planner, Classroom, ExamHub, MockStudio, Search, Memory, Jobs, Notifications,
Recommendations, Adaptive, Sessions, Goals, Composite, Administration, Platform.

## Backward compatibility

- No existing tool was renamed, removed, or had its input/output shape changed.
- No database schema, RLS policy, OAuth configuration, or public route was modified.
- All new tools are read-only unless they explicitly mutate user-owned data.
- Every response continues to carry the standard `metadata` envelope.

## Discovery flow for AI clients

1. `describe_platform` — high-level platform description.
2. `tool_catalog` — full categorised catalog (filter by `category` if needed).
3. `workflow_docs` — pick a workflow instead of chaining low-level calls.
4. `health_check` — verify connectivity + auth before a long session.

## Manifest

Regenerate the manifest after any MCP edit with `app_mcp_server--extract_mcp_manifest`.
