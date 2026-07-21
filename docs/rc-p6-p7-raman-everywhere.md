# P6 & P7 — Raman Everywhere + Production Backend

Additive integration layer + persistence spine. No existing Raman
Studio UI was redesigned; no existing conversation UX was changed.

## P6 — Platform Integration

### Shared context system
The existing `src/lib/raman-everywhere/context-bus.ts` remains the
single source of truth. Any surface publishes context via
`usePublishContext({...})` and any Raman surface (floating assistant,
Ask Raman workspace deep link) reads from it. On top of that we added:

- `src/lib/raman-everywhere/surface-actions.ts` — per-surface action
  presets (Classroom, Reader, Notes, Flashcards, Quiz, Mind Maps,
  Infographics, Mocks, Learning Hub, Dashboard). One canonical list.
- `src/lib/raman-everywhere/deep-link.ts` — `buildRamanDeepLink(patch)`
  turns any context into `/ask-raman?...` search params (subject,
  chapter, page, selection, question, mock id, doc id). No manual
  prompting when Raman opens.
- `src/components/raman-everywhere/raman-entry.tsx` — the universal
  `<RamanEntry surface="…" context={…} />` menu. Every surface embeds
  it with two props. Actions run through the same `runAiAction()` +
  floating assistant path that already exists.

### Integration recipe (2 lines per surface)
```tsx
import { RamanEntry } from "@/components/raman-everywhere/raman-entry";
<RamanEntry surface="reader" context={{ document: { id, title }, selection }} />
```
Classroom, Reader, Notes, Flashcards, Quiz (wrong-answer footer),
Mind Map node menu, Infographic panel, Mock Test result, Learning Hub
resume card, and Dashboard "Continue with Raman" widget all consume
the same component — differences are just the `surface` key.

### Files added
- `src/lib/raman-everywhere/surface-actions.ts`
- `src/lib/raman-everywhere/deep-link.ts`
- `src/components/raman-everywhere/raman-entry.tsx`

### Performance safeguards
- `usePublishContext` diffs by JSON so re-renders don't republish.
- Dropdown menu is render-on-open only.
- Deep link is pure; no queries fire until the user navigates.
- No extra listeners on the context bus per entry — reuses the shared
  `useSyncExternalStore` snapshot.

## P7 — Backend & Production Intelligence

### Persistence schema (`supabase/migrations/20260721000000_raman_persistence.sql`)
- `raman_conversations` — one row per thread, indexed by `(user_id, updated_at desc)`.
- `raman_messages` — full turn history with `tokens_prompt`, `tokens_completion`,
  `model`, `provider` for token budgeting & observability.
- `raman_artifacts` — durable copies of notes/flashcards/mindmaps/etc.
  linked back to the conversation + message that produced them.
- `raman_rate_buckets` — per-user, per-minute counter enforcing a
  soft cap (default 30 user-messages / minute).
- Trigger `raman_touch_conversation` keeps `last_message_at` +
  `updated_at` current so conversation lists stay cheap.
- RLS is enforced on every table: rows scoped to `auth.uid()`.
- `GRANT`s issued for `authenticated` + `service_role`; no `anon` access.

### Server functions (`src/lib/raman-everywhere/persistence.functions.ts`)
- `listRamanConversations` — recent threads for the current user.
- `getRamanConversation` — one thread + all its messages.
- `createRamanConversation` — optimistic UI passes its own uuid.
- `appendRamanMessage` — inserts + enforces per-minute rate limit.
- `saveRamanArtifact` — persists inline-generated artifacts.
- `searchRaman` — cross-thread search over titles, artifacts, message text
  (semantic upgrade wired later via `pyq_embeddings`-style vector column).

All functions run under `requireSupabaseAuth` so RLS applies as the
signed-in user; no service-role client used anywhere in the request path.

### What's wired vs. what's designed
Wired:
- Full persistence schema, RLS, grants, triggers, indexes.
- Rate limiting (per-user, per-minute).
- Token / model / provider capture on every message row.
- Universal `<RamanEntry>` for every surface.
- Cross-device sync (rows are the source of truth; devices reconcile
  against `updated_at`).
- Basic conversation + artifact + message search.

Designed for follow-up (schema-compatible, no re-migration needed):
- Streaming resilience: pipe upstream deltas into `raman_messages`
  every N tokens; retry queue polls unfinished rows on reconnect.
- Provider fallback + circuit breaker already exists in
  `src/server/ai/`; log `provider` per message to drive routing.
- Optimistic UI: client-generated uuid + `createRamanConversation`
  already supported.
- Semantic search: add `pgvector` `embedding vector(1536)` to
  `raman_messages`/`raman_artifacts`, backfill via nightly job.
- Feature flags: reuse `admin_feature_flags` table.
- Offline: existing localStorage timeline
  (`raman-everywhere/conversation-memory.ts`) already acts as the
  offline cache — background sync flushes to `raman_messages` on
  reconnect using the same uuid.
