# P23.1 — Growth, Community & Viral Referral Intelligence

Additive layer over the shipped P23 platform. Zero rewrites. Reuses existing engines (`src/integrations/referrals/*`), server fns (`src/lib/referrals.functions.ts`), design primitives (`App*`), fraud engine, analytics, notifications, and Raman memory.

## Scope confirmation

Before I build all 13 parts, confirm a few choices — some meaningfully change surface area and DB shape.

1. **Landing route** — `/join/$referralCode` as a **public** route (SSR head/OG per code, no auth). Attribution is written to a signed httpOnly cookie + `localStorage` fallback and consumed at signup. Confirm public route + cookie approach.
2. **Attribution durability** — cookie TTL = campaign expiry (default 30d). Prevent replacement: first-write-wins per browser; new code only overrides if no prior signup started. OK?
3. **Communities** — derive from `profiles` (institution/city/state) — no manual join UI in this phase. New tables: `communities`, `community_memberships` (auto-populated by trigger on profile update). New route `/community/$slug` (public, safe fields only). Confirm auto-derivation vs. explicit opt-in.
4. **OG image** — dynamic PNG generated in a public server route `/api/public/og/referral/$code` using `@vercel/og` (Satori/edge-compatible). Cached 24h. Alternative: static per-user PNG uploaded to storage on first request. Prefer `@vercel/og`?
5. **Celebrations** — one shared `<CelebrationOverlay>` primitive + `useCelebration()` hook driven by a queue. Confetti via `canvas-confetti` (respects `prefers-reduced-motion`). OK to add dep.
6. **Seasonal campaigns** — extend existing `referral_campaigns` with `theme_tokens jsonb`, `reward_multiplier`, `season_key`, `badge_id`. No new campaign table.
7. **Raman integration** — one new adapter `src/integrations/referrals/raman-adapter.ts` that writes proactive insights into existing `raman_user_memory` + `nova_recommendations` on qualification / level-up events. No prompt changes.
8. **Navigation** — keep `/referrals` working. Add new pathless section `/community/*` with tabs (Invite, Ambassador, Communities, Leaderboards, Campaigns, Achievements). Sidebar gets a single "Community" entry that lands on Invite tab. No breaking rename.
9. **Admin** — extend existing `/admin/referrals` with new tabs (Attribution, Heatmaps, Communities, Campaigns, Seasons, Channels, Institutions, Funnel, Trends). No new admin route.

## Database (1 migration, additive)

New tables (all with GRANTs + RLS):
- `referral_attributions` — `id, referral_code, visitor_hash, ip_hash, user_agent_hash, first_seen_at, expires_at, converted_user_id, converted_at, source, utm_*`. RLS: user reads own converted rows; service_role full.
- `referral_landing_events` — view/click/share telemetry keyed by `referral_code`. Anon insert allowed via edge validation.
- `communities` — `id, kind (college|university|school|institute|department|city|state), name, slug, country, metadata`. Public read.
- `community_memberships` — `user_id, community_id, role, joined_at`. RLS: user reads own + public aggregate via SECURITY DEFINER function.
- `celebration_events` — `user_id, kind, payload, seen_at`. RLS: user own.
- `referral_share_events` — `user_id, referral_code, channel, occurred_at`.

Extend:
- `referral_campaigns`: add `season_key text`, `theme_tokens jsonb`, `reward_multiplier numeric default 1`, `badge_slug text`.
- `profiles`: add `institution_name text`, `institution_kind text`, `city text`, `state text` (nullable) — used by community trigger.

Trigger: `on_profile_update_sync_communities` auto-upserts `community_memberships`.

## Services (`src/integrations/referrals/`)

- `attribution.ts` — cookie sign/verify (HMAC via `SUPABASE_SERVICE_ROLE_KEY` derived subkey), read/write, consume on signup, first-write-wins.
- `landing.ts` — inviter profile fetch (safe fields only), event logging.
- `community-engine.ts` — derive-from-profile, list, leaderboard, aggregate stats.
- `celebration-engine.ts` — emit + queue, dedupe by kind+day.
- `season-engine.ts` — active season resolver, multiplier application (reuses existing `reward-engine`).
- `og-image.ts` — Satori template for referral OG.
- `raman-adapter.ts` — emit proactive insights via existing memory/notification adapters.
- `share-metadata.ts` — channel tagging helpers.

## Server fns (`src/lib/`)

- `attribution.functions.ts` — `getInviterByCode` (public via publishable client + narrow policy), `recordLandingView`, `recordLandingClick`, `recordShareClick`, `consumeAttribution` (auth), `getAttributionStatus`.
- `community.functions.ts` — `getMyCommunities`, `getCommunity`, `getCommunityLeaderboard`, `getCommunityStats`.
- `celebrations.functions.ts` — `getPendingCelebrations`, `markCelebrationSeen`.
- `growth-admin.functions.ts` — admin-gated (has_role) analytics: attribution funnel, heatmap, community growth, campaign perf, channel perf, institution ranking, trends, CSV export.

## Server routes (public)

- `/api/public/og/referral/$code.ts` — dynamic OG PNG via `@vercel/og`.
- `/api/public/hooks/attribution-tick.ts` — daily prune of expired attributions (cron).

## UI

- `src/routes/join.$referralCode.tsx` — **public** landing. Head: inviter-personalized title/desc + `og:image` → OG route. Sections: inviter card (name, ambassador level, badge, institution), referral message, benefits, learning rewards, CTAs (Join / Continue). Sets attribution cookie.
- `src/routes/_authenticated/community/route.tsx` — layout with tabs.
  - `community/index.tsx` (redirects to invite)
  - `community/invite.tsx` (wraps existing `/referrals` content)
  - `community/ambassador.tsx` (existing level tracker)
  - `community/communities.tsx` (my communities + browse)
  - `community/$slug.tsx` (public community view)
  - `community/leaderboards.tsx` (global + community + season)
  - `community/campaigns.tsx` (active + upcoming campaigns)
  - `community/achievements.tsx` (rewards/badges history)
- `/referrals` route stays; renders a soft-deprecation banner linking to `/community/invite` but keeps functioning identically.
- Sidebar: add "Community" entry alongside existing "Invite Friends".
- Admin: extend `admin.referrals.tsx` with new tabs (no new route).

Shared primitives (new, in `src/components/growth/`):
- `CelebrationOverlay.tsx` + `useCelebration.ts` (queue, reduced-motion, confetti)
- `InviterCard.tsx`
- `CommunityCard.tsx`
- `SeasonBanner.tsx`
- `ShareChannelPicker.tsx` (extends existing share buttons with channel tagging)

## Analytics

Add event constants to existing `analytics-adapter.ts` — 13 new events from Part 11. No new pipeline.

## Security

- Attribution cookie: HMAC signed, httpOnly, sameSite=lax, 30d.
- First-write-wins; existing attribution not overwritten unless expired.
- OG route: rate-limited per IP (100/hr) via existing fraud engine helper.
- Community reads: SECURITY DEFINER aggregate function; no PII exposed to anon (only display_name + ambassador_level).
- All new tables enable RLS with owner-scoped policies + narrow anon SELECT where public.

## Tests (`src/lib/__tests__/`, `bun:test`)

- `attribution.test.ts` — sign/verify, first-write-wins, expiry, consumption.
- `community-engine.test.ts` — derive from profile, membership dedupe.
- `celebration-engine.test.ts` — queue, dedupe, reduced-motion branch.
- `season-engine.test.ts` — active resolver, multiplier math.
- `share-metadata.test.ts` — channel tagging round-trip.
- `growth-admin.test.ts` — role gating, funnel math.
- `raman-adapter.test.ts` — insight emission with mocked memory.
- `landing.test.ts` — inviter fetch scope, event logging.

Typecheck + lint clean; no skipped tests.

## Deliverables

- 1 migration
- ~10 new service files
- ~4 new `.functions.ts` files
- 2 new public server routes (OG, cron)
- ~10 new route files under `community/*` + 1 public `/join/$code`
- ~5 new shared primitives
- Extended admin tabs in existing route
- ~8 test files
- No modifications to existing referral engine internals, prompts, or Raman AI behavior

## Trim options (reply with any)

- **skip OG dynamic images** (use static hero image) → drops `@vercel/og` dep and OG route
- **skip communities** → drops `communities`, `community_memberships`, related routes + admin tabs
- **skip seasonal theming** → keep multipliers, drop `theme_tokens`
- **skip Raman adapter** → drops proactive insights
- **defer admin tab expansion** → keep existing admin as-is

Reply **"go"** to build everything, or list trims.
