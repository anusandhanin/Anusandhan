# Super Admin Security Hardening

Complements `docs/admin-authorization.md`. Describes the enterprise
hardening layer: MFA enforcement, step-up authentication, admin
notifications, and session management.

## MFA is required for every admin

- Enforced at the `/admin` layout gate (`src/routes/_authenticated/admin.tsx`).
- Users without a verified TOTP factor are redirected to
  `/admin/enroll-mfa`, which walks them through Supabase's TOTP flow
  (QR + 6-digit verification).
- Users with a factor but only `aal1` this session are prompted to verify
  before the gate lets them in.
- `admin_mfa_status` mirrors the enrollment summary so the UI can render
  compliance without extra Auth API calls.

If a user loses their authenticator, a Super Admin must remove their MFA
factors via the Supabase Admin API and force a password reset via
`/admin/sessions`.

## Step-up authentication

Every privileged mutation calls `requireStepUp(authz)` before touching
data. A step-up proof is minted by:

- `requestPasswordStepUp` — re-authenticates the caller with their
  current password using a scratch Supabase client that does not touch
  the active session.
- `requestTotpStepUp` — issues an MFA challenge and verifies the code
  via the caller's authenticated Supabase client.

Proofs live in `admin_step_up_verifications` for 5 minutes and are
consulted by `has_fresh_step_up(user_id, max_age_seconds)`.

Currently guarded actions:

- Grant/revoke any role (`grantRole`, `revokeRole`)
- Bulk role operations
- Session revocation (single, all)
- Force password reset
- (extend by calling `requireStepUp(authz)` before the mutation)

The UI catches `step_up_required` errors from any mutation, opens
`<StepUpDialog />`, and retries the exact mutation once the proof is
minted. This means new privileged actions only need the server-side
guard; existing dialogs handle the re-verify prompt automatically as
long as they use the "retry on step-up" pattern from `admin.roles.tsx`.

## Multiple Super Admins, minimum one always

- Promotion happens via `bootstrap_super_admin` (only when zero exist) or
  by an existing Super Admin using the standard grant flow.
- The database trigger `user_roles_super_admin_floor` refuses any
  delete/update that would bring the Super Admin count to zero.
- Server code additionally refuses to revoke `super_admin` from the
  `/admin/roles` surface — the only legitimate path is another Super
  Admin performing a grant + the outgoing Super Admin's own revoke,
  never a single actor demoting the last one.

## Notifications

`admin_notifications` receives:

- Role grants/revokes (target user + all other Super Admins).
- Super Admin promotions.
- Sign-ins from new devices (populated by the sign-in listener → future).
- Session revocations and forced password resets.
- MFA enrollment/removal (future).

`channel` is `in_app`, `email`, or `both`. `email_status` moves from
`pending` → `sent`/`failed`/`suppressed` when Lovable Emails dispatches
the notification (queue-driven; no synchronous email calls in mutation
paths). The in-app inbox lives at `/admin/notifications` and polls every
30 s.

## Active sessions

`/admin/sessions` (Super Admin only) allows:

- Searching users by email or id.
- Listing active `auth.sessions` for the selected user via
  `admin_list_user_sessions` (SECURITY DEFINER, super_admin gated).
- Revoking a single session (`admin_revoke_session`).
- Revoking all sessions (`auth.admin.signOut(userId, "global")`).
- Forcing a password reset (global sign-out + Supabase recovery link).

Every mutation writes to `admin_session_revocations` and emits a
notification to the target user + all other Super Admins.

## Recommended: dedicated admin accounts

Personal email accounts pose two risks:

1. Losing access (job change, provider outage) locks the org out.
2. A compromised personal password reaches production.

Provision Super Admin accounts on a workspace email domain (e.g.
`admin-alice@yourdomain.com`), with a hardware or platform authenticator
enrolled at first sign-in, and keep at least two Super Admins at all
times so the "last super admin" invariant never becomes an operational
blocker. Personal accounts may still hold `admin` for daily work.

## Extending the model

To protect a new mutation:

```ts
import { buildAuthzContext, requireCap } from "@/lib/authz/server";
import { requireStepUp } from "@/lib/authz/step-up";

export const dangerousThing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(...)
  .handler(async ({ context, data }) => {
    const authz = await buildAuthzContext(context);
    await requireCap(authz, "system.security.view"); // or a new capability
    await requireStepUp(authz);
    // ... perform action
    // Optional: dispatch notifications to interested parties
  });
```

The client retry-on-`step_up_required` pattern from `admin.roles.tsx`
handles the dialog automatically — no new UI wiring required.
