# Admin Authorization — Canonical Guide

This document is the single source of truth for how authorization works in
Anusandhan. It covers the role hierarchy, the capability model, permission
evaluation, the tamper-evident audit chain, invitations, session refresh,
impersonation, and feature flags.

If you are adding a new admin capability, a new gated feature, or a new
mutation that touches roles / user data, **read this file first**.

---

## 1. Role hierarchy

Roles live in `public.user_roles` (auth-only; never stored on `profiles`).
The hierarchy is defined in `src/lib/authz/permissions.ts`:

| Role          | Rank | Purpose                                              |
| ------------- | ---: | ---------------------------------------------------- |
| `super_admin` |  100 | Owns every capability. Only role that can grant admin. |
| `admin`       |   90 | Full operational access. Cannot elevate to admin.    |
| `moderator`   |   60 | Reviews reports, flags, and community content.       |
| `editor`      |   40 | Creates and edits learning content.                  |
| `support`     |   30 | Read-only tools for helping learners.                |
| `student`     |   10 | Default account. No admin surface.                   |

**Invariants:**

- Zero Super Admins is impossible. `public.user_roles_super_admin_floor` is a
  `BEFORE DELETE` trigger that raises `check_violation` if a delete would
  leave zero Super Admins. This holds regardless of how the delete is issued
  (server fn, supabaseAdmin write, raw SQL — the trigger fires either way).
- `super_admin` is never grantable or revocable from the admin UI. It can
  only be established once via `bootstrap_super_admin(_user_id)`, which
  refuses to run if any Super Admin already exists.

## 2. Capability model

Features authorize by **capability**, not role string. Capabilities live in
`Capability` (union type) and `MIN_ROLE` (mapping to the minimum required
role rank) inside `src/lib/authz/permissions.ts`. `CAPABILITY_GROUPS`
organizes them for the admin UI.

Groups: Users · Roles · Content · AI · Exams · Analytics · Payments · System.

Never inline `has_role(...)` in a new feature. Always call `requireCap(authz,
"…")` on the server (see §3).

## 3. Permission evaluation flow

Every mutating admin server function follows the same shape:

```ts
export const grantRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])          // (1) session mandatory
  .inputValidator(validateMutationInput)      // (2) validate + shape input
  .handler(async ({ context, data }) => {
    const authz = await buildAuthzContext(context); // (3) load roles ONCE
    await requireCap(authz, "roles.grant_admin");   // (4) throw + audit on deny
    // … perform the action via supabaseAdmin …
    await writeAudit(supabaseAdmin, authz, {...}); // (5) hash-chained audit
    return { ok: true };
  });
```

`buildAuthzContext` loads the caller's roles once, builds an O(1) capability
set (`CapabilityCache`), and captures request IP / user-agent. Everything
downstream reads the cache; there is no per-check DB round-trip.

`requireCap` throws a 403-shaped error AND logs a
`permission_denied` row into `admin_security_events`, so denied attempts show
up in the security dashboard.

`canRevoke` and `grantableRoles` are the two client-facing helpers UI uses
to hide buttons the caller can't actually invoke.

## 4. Audit architecture

Table: `public.role_audit_log`. Immutable — a `BEFORE UPDATE OR DELETE`
trigger raises on any modification attempt.

Every insert is sealed by `role_audit_log_seal()` (a `BEFORE INSERT`
trigger) which:

1. Reads the most recent row's `entry_hash` as `previous_hash`.
2. Computes `entry_hash = SHA-256(previous_hash | created_at_utc | actor_id |
   target_id | action | role | previous_role | reason)`.
3. Writes both fields into the new row.

This forms a verifiable chain. Any tampered field — content, order, or a
missing row — breaks the chain from that point forward.

Verification:

- `role_audit_verify_chain(_limit int)` — admin-callable RPC that recomputes
  every entry hash and returns rows where `expected != actual`.
- `verifyAuditChain` server fn exposes this to admins with
  `roles.audit.verify`.

Export:

- `exportAuditLog` server fn produces CSV or JSON with filters (date range,
  actor, target, action, role, reason contains). Restricted to
  `roles.audit.export`.

Hashes are **internal**. Never render them in the UI.

## 5. Invitation lifecycle

Table: `public.admin_invitations`.

```text
create → pending → accepted        (invitee follows the token link)
                → revoked          (admin revokes; audited)
                → expired          (14-day TTL, revalidated on accept)
```

- `createInvitation` requires `roles.invite` AND
  `grantCapability(targetRole)`. Abuse guard: max 5 pending invitations per
  email.
- The token (24 random bytes, hex-encoded) is returned once to the caller.
- `revokeInvitation` requires `roles.invite`, updates the row to `revoked`,
  and writes an `invite_revoke` audit entry.
- On acceptance (elsewhere), record an `invite_accept` audit entry and
  transition the row to `accepted`.

## 6. Session refresh flow

Role changes must reach the affected user without requiring logout / login.

Client wiring (in the AppShell / auth root):

```ts
supabase
  .channel("me-role-changes")
  .on("postgres_changes", { event: "*", schema: "public", table: "user_roles",
    filter: `user_id=eq.${uid}` }, () => {
    queryClient.invalidateQueries({ queryKey: ["me", "permissions"] });
    router.invalidate();
  })
  .subscribe();
```

`getMyPermissions` is the read used across the app to gate UI. Invalidating
that query pulls the fresh capability set. If the user loses access to the
current route, the parent `_authenticated/admin` guard redirects to
`/access-denied` — no logout is required.

`getMyPermissions` also returns `isLastSuperAdmin: true` when the caller is
the only Super Admin, so the UI can render a warning banner.

## 7. Feature flags

Table: `public.admin_feature_flags`. Reads are open to authenticated users;
writes require `system.feature_flags.write` (super_admin only).

Canonical keys: `ask_raman_beta`, `learning_graph`, `mock_studio_ai`,
`ocr_pipeline`, `payments`, `analytics_v2`, `impersonation`.

Server-side check helper:

```ts
if (!(await isFeatureEnabled(ctx, "payments"))) throw new Error("Disabled");
```

A gated feature must combine a capability check with a flag check. Frontend
visibility is never sufficient.

## 8. Impersonation (safe mode)

Only `super_admin`. The `impersonation` feature flag must be enabled.

- `startImpersonation({ targetId, reason })` — closes any prior active
  session for the caller, opens a new one, logs `impersonation_start`.
- `getActiveImpersonation()` — the AppShell calls this on load to render the
  banner and switch to read-only mode.
- `stopImpersonation()` — ends the active session, logs `impersonation_end`.
- `requireNoActiveImpersonation(ctx)` — guard usable inside any mutating
  server fn to refuse writes while impersonating.

Every session is persisted in `admin_impersonation_sessions` with actor,
target, IP, user agent, start, and end timestamps.

## 9. Security guarantees

- Every authorization decision runs server-side; frontend controls are UX,
  not enforcement.
- RLS on `user_roles`, `admin_invitations`, `role_audit_log`,
  `admin_impersonation_sessions`, and `admin_security_events` restricts
  reads to admins / super_admins.
- `supabaseAdmin` is only imported inside server-fn handlers after the
  caller's capability has been verified.
- The last-super-admin trigger + capability wall + audit chain together make
  privilege escalation, silent role changes, and log tampering detectable.
- Permission denials are logged as `permission_denied`; explicit escalation
  attempts (calling revoke on a role you can't touch) are logged as
  `role_escalation_attempt`.

## 10. How to add a new capability

1. Add the string to the `Capability` union in `src/lib/authz/permissions.ts`.
2. Add it to `MIN_ROLE` with the minimum role.
3. Add it to the appropriate group inside `CAPABILITY_GROUPS`.
4. In your server function, call `requireCap(authz, "your.capability")`.
5. In UI, gate the control with `getMyPermissions().capabilities["your.capability"]`.

Typecheck will fail if you skip step 2 (the mapping is exhaustive). That is
intentional.

## 11. Example: adding a bulk delete users action

```ts
// src/lib/authz/permissions.ts
export type Capability = "users.delete" | /* … */;
const MIN_ROLE: Record<Capability, AppRole> = { "users.delete": "super_admin", /* … */ };

// src/lib/admin-users.functions.ts
export const bulkDeleteUsers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(validateBulk)
  .handler(async ({ context, data }) => {
    const authz = await buildAuthzContext(context);
    await requireCap(authz, "users.delete");
    await requireNoActiveImpersonation(authz.ctx); // block while impersonating
    // …
  });

// Component
const perms = useSuspenseQuery({ queryKey: ["me","permissions"],
  queryFn: () => getMyPermissions() });
if (perms.data.capabilities["users.delete"]) <BulkDeleteButton />;
```

## 12. Files map

| Path                                              | Role                                             |
| ------------------------------------------------- | ------------------------------------------------ |
| `src/lib/authz/permissions.ts`                    | Roles, capabilities, groups, `can`, `requireCapability` |
| `src/lib/authz/server.ts`                         | `buildAuthzContext`, `requireCap`, security-event helper |
| `src/lib/admin-roles.functions.ts`                | Role reads, mutations, bulk, invitations, export, verify, bootstrap |
| `src/lib/authz/feature-flags.functions.ts`        | Flag reads, writes, `isFeatureEnabled`           |
| `src/lib/authz/impersonation.functions.ts`        | Start / stop / active session / read-only guard  |
| `src/routes/_authenticated/admin.tsx`             | Parent auth gate — redirects to `/access-denied` |
| `src/routes/_authenticated/admin.index.tsx`       | Admin dashboard overview                         |
| `src/routes/_authenticated/admin.roles.tsx`       | Role, invitation, audit management UI            |
| `src/routes/_authenticated/access-denied.tsx`     | 403 page with the requested URL preserved        |

## 13. Non-goals

- No client-side authorization decisions.
- No role logic on `profiles` or any table other than `user_roles`.
- No manual SQL for granting roles in production. Use the UI, or the
  idempotent bootstrap RPC.
- No mixing of feature flags with capability semantics — flags gate
  availability, capabilities gate who can use the available feature.
