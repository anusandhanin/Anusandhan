## Super Admin Security Hardening — Implementation Plan

Layer-by-layer hardening on top of the existing authorization system (roles, capabilities, audit chain, last-super-admin floor). Everything runs server-side; UI only reflects server-verified state.

### 1. MFA enforcement for admin roles

**Database**
- New table `admin_mfa_status` (auth-only reads, service_role writes) tracking `user_id`, `aal_level`, `enrolled_at`, `last_verified_at`, `factor_types[]`.
- Trigger `mfa_check_on_admin_grant`: warns via audit (`mfa_pending`) when granting admin+ to a user with no enrolled factor — grant still succeeds but the user is flagged.
- New view `admin_mfa_compliance` for the dashboard.

**Server**
- `getMyMfaStatus()` — reads `auth.mfa.listFactors()` via the caller's session, returns `{ enrolled, aal, factors, requiresEnrollment }`.
- `requireAdminMfaEnrolled()` guard used by the admin gate: if role ≥ admin and no verified factor, redirect to `/admin/enroll-mfa`.

**Client**
- `/admin/enroll-mfa` — TOTP enrollment wizard using `supabase.auth.mfa.enroll/challenge/verify`.
- `_authenticated/admin.tsx` guard blocks admin surface until MFA is enrolled AND current session is `aal2` (grace period: 24h from grant, banner shown).

### 2. Step-up authentication for privileged actions

**Server**
- New table `admin_step_up_verifications` (`user_id`, `verified_at`, `method`, `expires_at`, `nonce`). TTL 5 minutes.
- `requestStepUp({ method: "password" | "totp", credential })` server fn — verifies password via `supabase.auth.signInWithPassword` (re-auth) or a TOTP challenge, then writes a verification row and returns a signed nonce.
- `requireStepUp(ctx, nonce)` — server helper called at the top of every privileged handler. Rejects if no valid verification within the last 5 minutes.

**Wire step-up into these existing server fns:**
- `grantRole`, `revokeRole`, `bulkGrantRole`, `bulkRevokeRole`
- `createInvitation`, `revokeInvitation`
- `bootstrapSuperAdmin`
- `exportAuditLog`, `verifyAuditChain`
- `startImpersonation`
- `setFeatureFlag`
- New: `revokeSession`, `revokeAllSessions`, `forcePasswordReset`

**Client**
- `<StepUpDialog />` reusable modal that requests password/TOTP, calls `requestStepUp`, then invokes the wrapped mutation with the returned nonce. Mutation wrappers in `admin.roles.tsx` and other admin surfaces use it.

### 3. Multiple Super Admins with floor of one

Already enforced by `prevent_last_super_admin_removal` trigger + `count_super_admins()`. No change needed. Verify the UI supports many:
- Roles page shows all super_admins in a dedicated "Super Admins" section with a warning banner when count = 1.
- `getMyPermissions` already returns `isLastSuperAdmin`; UI already warns.

### 4. Email notifications

**Prerequisite:** Lovable Emails infrastructure (`setup_email_infra` + `scaffold_transactional_email` + auth email templates).

**Templates** (`src/lib/email-templates/`):
- `admin-role-changed.tsx` — sent to target user + all super_admins when role is granted/revoked.
- `super-admin-promoted.tsx` — sent to all existing super_admins on new super_admin creation.
- `admin-new-login.tsx` — sent to the admin when a new sign-in is detected.
- `admin-new-device.tsx` — sent when sign-in comes from a fingerprint (UA + IP city) not seen before.

**Triggering**
- Role changes: `grantRole` / `revokeRole` enqueue emails after the audit write.
- Logins: new server route `/api/public/admin/login-notify` called from the client after successful sign-in when the user has admin+ role; hashes UA+IP, checks `admin_known_devices` table, enqueues appropriate template.
- Table `admin_known_devices` (`user_id`, `fingerprint_hash`, `first_seen_at`, `last_seen_at`, `ip_city`, `user_agent_summary`).

### 5. Active Sessions page

**Database**
- No new table needed for session listing — read from `auth.sessions` via `supabaseAdmin` (service role).
- `admin_session_revocations` audit table for who revoked what.

**Server functions**
- `listUserSessions(userId)` — super_admin only, step-up required. Returns sessions with `id`, `created_at`, `refreshed_at`, `user_agent`, `ip`, `not_after`.
- `revokeSession(sessionId, targetUserId)` — calls `supabaseAdmin.auth.admin.signOut(userId, 'others')` or per-session revocation via `auth.sessions` delete; step-up required; writes audit + notification email.
- `revokeAllUserSessions(userId)` — calls `supabaseAdmin.auth.admin.signOut(userId, 'global')`.
- `forcePasswordReset(userId)` — calls `supabaseAdmin.auth.admin.generateLink({ type: 'recovery' })` and sends via app email; step-up required.

**Client**
- `/admin/sessions` route — user picker + session table with revoke buttons; "Revoke all sessions" and "Force password reset" actions per-user, each gated by `<StepUpDialog />`.

### 6. Dedicated admin account recommendation + docs

- Add banner in `/admin` when a super_admin's email matches common personal-domain patterns (gmail, outlook, yahoo, icloud, hotmail): "Consider a dedicated admin account on your organization domain."
- Extend `docs/admin-authorization.md` with three new sections: "MFA policy", "Step-up auth", "Session hygiene & account separation".
- New `docs/admin-security-best-practices.md` with the operational playbook (rotation, dedicated accounts, MFA methods, incident response).

---

### Technical notes

- All new server functions follow the existing `buildAuthzContext → requireCap → requireStepUp → action → audit + notify` shape.
- Step-up nonces are HMAC-signed with a `STEP_UP_SIGNING_KEY` secret (auto-generated).
- Email sending uses Lovable Emails; templates gracefully no-op if email infra isn't set up yet.
- `admin.tsx` layout guard becomes: authenticated → has role ≥ support → MFA enrolled (if admin+) → render. Non-MFA admins bounce to `/admin/enroll-mfa`; grace period shown as a banner for the first 24h after promotion.
- Session revocation and force-reset are super_admin-only; audit-logged; target user notified by email.

### Order of implementation

1. Email infrastructure + auth templates (prerequisite).
2. MFA status tracking + enrollment flow + gate.
3. Step-up server + client dialog.
4. Wire step-up into existing privileged fns.
5. Notification templates + triggering.
6. Login/device tracking route.
7. Sessions page + revoke + force-reset.
8. Docs + banner.

### Out of scope

- WebAuthn/passkeys (Supabase MFA in this stack is TOTP; passkey-as-MFA needs a separate track).
- SSO / SAML enforcement for admins.
- Anomaly detection beyond "new device fingerprint".
- Rate-limiting the step-up dialog (relies on Supabase Auth's built-in throttling).
