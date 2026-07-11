/**
 * Referral & Ambassador server functions (P23).
 *
 * Client-safe module (`*.functions.ts`): heavy server-only helpers live in
 * `*.server.ts` where needed, admin client is loaded inside handlers.
 */

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { hashIdentifier, isDisposableEmail } from "@/integrations/beta/fraud";
import {
  buildDeepLink,
  buildInviteUrl,
  buildQrImageUrl,
  generateReferralCode,
  isReferralCodeValid,
  evaluateReferralFraud,
  evaluateQualification,
  resolveRewards,
  summarizeRewards,
  levelFor,
  progressToNext,
  activeCampaign,
  seasonKey,
  rankRows,
  type AmbassadorLevel,
  type Campaign,
  type FraudSignalDetail,
  type LeaderboardPeriod,
  type LeaderboardRow,
  type LeaderboardScope,
  type RefereeActivity,
  type Reward,
} from "@/integrations/referrals";

// --------------------------- shared helpers ------------------------------

async function loadCampaigns(supabase: any): Promise<Campaign[]> {
  const { data } = await supabase.from("referral_campaigns").select("*");
  return (data ?? []) as Campaign[];
}

async function loadLevels(supabase: any): Promise<AmbassadorLevel[]> {
  const { data } = await supabase
    .from("student_ambassador_levels")
    .select("*")
    .order("sort_order", { ascending: true });
  return (data ?? []) as AmbassadorLevel[];
}

async function logEvent(
  supabase: any,
  userId: string | null,
  name: string,
  referralId: string | null,
  properties: Record<string, unknown> = {},
) {
  await supabase.from("referral_events").insert({
    user_id: userId,
    referral_id: referralId,
    name,
    properties,
  });
}

async function requireAdmin(supabase: any, userId: string): Promise<void> {
  const { data, error } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (error || !data) throw new Error("Forbidden: admin required");
}

// --------------------------- referral code -------------------------------

export const getOrCreateReferralCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const existing = await supabase
      .from("referral_codes")
      .select("code")
      .eq("user_id", userId)
      .maybeSingle();
    if (existing.data?.code) return { code: existing.data.code as string };

    // Retry on unique-collision (~1 in 32^8 chance but be defensive).
    for (let i = 0; i < 5; i++) {
      const code = generateReferralCode();
      const ins = await supabase
        .from("referral_codes")
        .insert({ user_id: userId, code })
        .select("code")
        .maybeSingle();
      if (!ins.error && ins.data?.code) return { code: ins.data.code as string };
    }
    throw new Error("Could not allocate referral code");
  });

// --------------------------- dashboard -----------------------------------

export interface ReferralDashboard {
  code: string;
  inviteUrl: string;
  deepLink: string;
  qrUrl: string;
  progress: {
    sent: number;
    signedUp: number;
    qualified: number;
    rejected: number;
    rewarded: number;
    premiumDaysEarned: number;
    aiCreditsEarned: number;
  };
  level: AmbassadorLevel;
  nextLevel: AmbassadorLevel | null;
  levelPercent: number;
  recent: Array<{
    id: string;
    status: string;
    createdAt: string;
    completedAt: string | null;
    channel: string | null;
  }>;
  rewards: Array<{
    id: string;
    type: string;
    value: Record<string, string | number | boolean | null>;
    grantedAt: string;
  }>;
  leaderboardPosition: number | null;
}


export const getReferralDashboard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { origin?: string }) => input)
  .handler(async ({ data, context }): Promise<ReferralDashboard> => {
    const { supabase, userId } = context;
    const origin = data.origin || "https://anusandhan.app";

    // Ensure code exists.
    let code: string;
    {
      const existing = await supabase
        .from("referral_codes")
        .select("code")
        .eq("user_id", userId)
        .maybeSingle();
      if (existing.data?.code) code = existing.data.code as string;
      else {
        code = generateReferralCode();
        await supabase.from("referral_codes").insert({ user_id: userId, code });
      }
    }

    const [invitesRes, rewardsRes, levelsRes] = await Promise.all([
      supabase
        .from("referral_invites")
        .select("id,invite_status,created_at,completed_at,channel")
        .eq("inviter_id", userId)
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("referral_rewards")
        .select("id,reward_type,reward_value,granted_at")
        .eq("user_id", userId)
        .order("granted_at", { ascending: false })
        .limit(20),
      loadLevels(supabase),
    ]);

    const invites = invitesRes.data ?? [];
    const rewards = rewardsRes.data ?? [];
    const levels = levelsRes;

    const counts = {
      sent: invites.length,
      signedUp: invites.filter((i: any) => ["signed_up", "qualified", "rewarded"].includes(i.invite_status)).length,
      qualified: invites.filter((i: any) => ["qualified", "rewarded"].includes(i.invite_status)).length,
      rejected: invites.filter((i: any) => i.invite_status === "rejected").length,
      rewarded: invites.filter((i: any) => i.invite_status === "rewarded").length,
    };

    const summary = summarizeRewards(
      rewards.map((r: any) => ({
        type: r.reward_type,
        value: r.reward_value ?? {},
      })) as Reward[],
    );

    const { current, next, percent } = progressToNext(counts.qualified, levels);

    // Global rank from snapshot (best-effort).
    let leaderboardPosition: number | null = null;
    const snap = await supabase
      .from("leaderboard_snapshots")
      .select("rows")
      .eq("scope", "global")
      .eq("period", "all_time")
      .order("snapshot_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (snap.data?.rows) {
      const idx = (snap.data.rows as unknown as LeaderboardRow[]).findIndex((r) => r.user_id === userId);
      if (idx >= 0) leaderboardPosition = idx + 1;
    }


    const inviteUrl = buildInviteUrl({ origin, code });

    return {
      code,
      inviteUrl,
      deepLink: buildDeepLink({ origin, code }),
      qrUrl: buildQrImageUrl(inviteUrl),
      progress: {
        ...counts,
        premiumDaysEarned: summary.premiumDays,
        aiCreditsEarned: summary.aiCredits,
      },
      level: current,
      nextLevel: next,
      levelPercent: percent,
      recent: invites.map((i: any) => ({
        id: i.id,
        status: i.invite_status,
        createdAt: i.created_at,
        completedAt: i.completed_at,
        channel: i.channel ?? null,
      })),
      rewards: rewards.map((r: any) => ({
        id: r.id,
        type: r.reward_type,
        value: r.reward_value ?? {},
        grantedAt: r.granted_at,
      })),
      leaderboardPosition,
    };
  });

// --------------------------- record invite sent --------------------------

export const recordInviteSent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { channel: string; invitedEmail?: string; invitedPhone?: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const codeRow = await supabase
      .from("referral_codes")
      .select("code")
      .eq("user_id", userId)
      .maybeSingle();
    if (!codeRow.data?.code) throw new Error("Referral code missing");
    const referral_code = codeRow.data.code as string;

    const { data: invite, error } = await supabase
      .from("referral_invites")
      .insert({
        inviter_id: userId,
        invited_email: data.invitedEmail ?? null,
        invited_phone: data.invitedPhone ?? null,
        referral_code,
        channel: data.channel,
        invite_status: "sent",
      })
      .select("id")
      .maybeSingle();
    if (error) throw new Error(error.message);

    await logEvent(supabase, userId, "invite_sent", invite?.id ?? null, {
      channel: data.channel,
    });
    return { id: invite?.id ?? null };
  });

// --------------------------- redeem code (during onboarding) -------------

export const redeemReferralCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { code: string; ipHash?: string; deviceHash?: string; email?: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const code = data.code.trim().toUpperCase();
    if (!isReferralCodeValid(code)) return { ok: false, reason: "invalid_format" as const };

    // Resolve inviter.
    const inviterRow = await supabase
      .from("referral_codes")
      .select("user_id")
      .eq("code", code)
      .maybeSingle();
    if (!inviterRow.data?.user_id) return { ok: false, reason: "not_found" as const };
    const inviterId = inviterRow.data.user_id as string;

    // Hard rules: self referral, code reuse.
    const selfReferral = inviterId === userId;
    const already = await supabase
      .from("referral_invites")
      .select("id,invite_status")
      .eq("signup_user_id", userId)
      .maybeSingle();
    const codeReuse = !!already.data;

    // Loop detection: did the inviter previously sign up via this user's code?
    const inviterCode = await supabase
      .from("referral_codes")
      .select("code")
      .eq("user_id", userId)
      .maybeSingle();
    let loopDetected = false;
    if (inviterCode.data?.code) {
      const loop = await supabase
        .from("referral_invites")
        .select("id")
        .eq("signup_user_id", inviterId)
        .eq("referral_code", inviterCode.data.code)
        .maybeSingle();
      loopDetected = !!loop.data;
    }

    // Velocity: how many invites has the inviter tied to signups in last hour?
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const velocity = await supabase
      .from("referral_invites")
      .select("id", { count: "exact", head: true })
      .eq("inviter_id", inviterId)
      .gte("created_at", oneHourAgo);

    // Soft signals.
    const inviterEmailRes = await supabase
      .from("profiles")
      .select("email")
      .eq("id", inviterId)
      .maybeSingle();
    const inviterEmail = (inviterEmailRes.data as any)?.email ?? null;
    const signals: FraudSignalDetail = {
      self_referral: selfReferral,
      loop_detected: loopDetected,
      code_reuse: codeReuse,
      same_ip_hash: false,
      same_device_hash: false,
      velocity_last_hour: velocity.count ?? 0,
      disposable_email: data.email ? isDisposableEmail(data.email) : false,
      email_matches_referrer: !!(data.email && inviterEmail && data.email.toLowerCase() === String(inviterEmail).toLowerCase()),
    };
    if (data.ipHash) {
      const inviterIp = await supabase
        .from("referral_events")
        .select("properties")
        .eq("user_id", inviterId)
        .eq("name", "ip_seen")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      const seen = (inviterIp.data as any)?.properties?.ip_hash;
      if (seen && seen === data.ipHash) signals.same_ip_hash = true;
    }
    if (data.deviceHash) {
      const inviterDev = await supabase
        .from("referral_events")
        .select("properties")
        .eq("user_id", inviterId)
        .eq("name", "device_seen")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      const seen = (inviterDev.data as any)?.properties?.device_hash;
      if (seen && seen === data.deviceHash) signals.same_device_hash = true;
    }

    const decision = evaluateReferralFraud(signals);

    if (selfReferral || codeReuse) {
      return { ok: false, reason: selfReferral ? ("self_referral" as const) : ("code_reuse" as const) };
    }

    const { data: invite, error } = await supabase
      .from("referral_invites")
      .insert({
        inviter_id: inviterId,
        signup_user_id: userId,
        referral_code: code,
        invite_status: decision.needs_review ? "under_review" : "signed_up",
        completed_at: null,
      })
      .select("id")
      .maybeSingle();
    if (error) throw new Error(error.message);

    if (decision.needs_review) {
      await supabase.from("referral_fraud_signals").insert({
        referral_id: invite!.id,
        score: decision.score,
        signals: signals as unknown as Record<string, boolean | number>,
        reasons: decision.reasons,
        needs_review: true,
      });
    }


    await logEvent(supabase, userId, "signup_started", invite?.id ?? null, {
      code,
      fraud_score: decision.score,
    });
    if (data.ipHash) await logEvent(supabase, userId, "ip_seen", null, { ip_hash: await hashIdentifier(data.ipHash) });
    if (data.deviceHash) await logEvent(supabase, userId, "device_seen", null, { device_hash: data.deviceHash });

    return { ok: true, referralId: invite?.id ?? null, underReview: decision.needs_review };
  });

// --------------------------- evaluate qualification ----------------------

async function evaluateInviteInternal(
  supabase: any,
  inviteId: string,
): Promise<{ qualified: boolean; rewards: Reward[] } | null> {
  const inv = await supabase
    .from("referral_invites")
    .select("id,inviter_id,signup_user_id,invite_status")
    .eq("id", inviteId)
    .maybeSingle();
  if (!inv.data || !inv.data.signup_user_id) return null;
  if (["rewarded", "rejected"].includes(inv.data.invite_status)) return null;

  const signupUserId = inv.data.signup_user_id as string;
  const inviterId = inv.data.inviter_id as string;

  // Gather referee activity from existing platform tables (best-effort;
  // any missing table degrades gracefully to 0/false).
  const [profileRes, examRes, sessionsRes, quizRes] = await Promise.all([
    supabase.from("profiles").select("id,onboarding_completed_at,email_confirmed_at").eq("id", signupUserId).maybeSingle(),
    supabase.from("user_exam_selection").select("user_id").eq("user_id", signupUserId).maybeSingle(),
    supabase.from("learning_sessions").select("duration_seconds").eq("user_id", signupUserId),
    supabase.from("quiz_attempts").select("id", { count: "exact", head: true }).eq("user_id", signupUserId),
  ]);

  const profile = profileRes.data as any;
  const studyMinutes = Math.floor(
    ((sessionsRes.data ?? []) as any[]).reduce((s, r) => s + (Number(r.duration_seconds) || 0), 0) / 60,
  );
  const activity: RefereeActivity = {
    emailVerified: !!profile?.email_confirmed_at,
    onboardingComplete: !!profile?.onboarding_completed_at,
    examSelected: !!examRes.data,
    studyMinutes,
    quizAttempts: quizRes.count ?? 0,
    isPremium: false,
  };

  const campaigns = await loadCampaigns(supabase);
  const campaign = activeCampaign(campaigns as Campaign[]);
  const q = evaluateQualification(activity, campaign?.rules);
  if (!q.qualified) return { qualified: false, rewards: [] };

  // Compute rewards for the inviter.
  const levels = await loadLevels(supabase);
  const inviterQualified = await supabase
    .from("referral_invites")
    .select("id", { count: "exact", head: true })
    .eq("inviter_id", inviterId)
    .in("invite_status", ["qualified", "rewarded"]);
  const level = levelFor((inviterQualified.count ?? 0) + 1, levels);
  const rewards = resolveRewards("qualified", campaign, level);

  // Persist: mark invite rewarded, insert rewards, update progress.
  await supabase
    .from("referral_invites")
    .update({ invite_status: "rewarded", completed_at: new Date().toISOString() })
    .eq("id", inviteId);

  if (rewards.length) {
    await supabase.from("referral_rewards").insert(
      rewards.map((r) => ({
        referral_id: inviteId,
        user_id: inviterId,
        reward_type: r.type,
        reward_value: r.value,
        status: "granted",
        meta: { reason: r.reason ?? null },
      })),
    );
  }

  const summary = summarizeRewards(rewards);
  const progressRow = await supabase
    .from("referral_progress")
    .select("qualified,rewarded,premium_days_earned,ai_credits_earned")
    .eq("user_id", inviterId)
    .maybeSingle();
  const cur = progressRow.data ?? { qualified: 0, rewarded: 0, premium_days_earned: 0, ai_credits_earned: 0 };
  const nextQualified = (cur.qualified ?? 0) + 1;
  const newLevel = levelFor(nextQualified, levels);
  await supabase.from("referral_progress").upsert({
    user_id: inviterId,
    qualified: nextQualified,
    rewarded: (cur.rewarded ?? 0) + 1,
    premium_days_earned: (cur.premium_days_earned ?? 0) + summary.premiumDays,
    ai_credits_earned: (cur.ai_credits_earned ?? 0) + summary.aiCredits,
    current_level: newLevel.key,
  });

  await logEvent(supabase, inviterId, "qualified_referral", inviteId, { rewards });
  await logEvent(supabase, inviterId, "reward_granted", inviteId, { rewards });

  return { qualified: true, rewards };
}

export const evaluateReferralNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { inviteId: string }) => input)
  .handler(async ({ data, context }) => {
    const res = await evaluateInviteInternal(context.supabase, data.inviteId);
    return res ?? { qualified: false, rewards: [] };
  });

// --------------------------- leaderboard ---------------------------------

export const getLeaderboard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { scope?: LeaderboardScope; period?: LeaderboardPeriod; limit?: number }) => input,
  )
  .handler(async ({ data, context }): Promise<{ rows: LeaderboardRow[]; snapshotAt: string | null }> => {
    const { supabase } = context;
    const scope = data.scope ?? "global";
    const period = data.period ?? "all_time";
    const snap = await supabase
      .from("leaderboard_snapshots")
      .select("rows,snapshot_at")
      .eq("scope", scope)
      .eq("period", period)
      .order("snapshot_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const rows = (snap.data?.rows as LeaderboardRow[] | undefined) ?? [];
    return { rows: rankRows(rows).slice(0, data.limit ?? 50), snapshotAt: snap.data?.snapshot_at ?? null };
  });

// --------------------------- ambassador levels list ---------------------

export const getAmbassadorLevels = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AmbassadorLevel[]> => {
    return loadLevels(context.supabase);
  });

// --------------------------- admin ---------------------------------------

export const adminListFraudQueue = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { limit?: number }) => input)
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { data: rows, error } = await context.supabase
      .from("referral_fraud_signals")
      .select("id,referral_id,score,signals,reasons,needs_review,resolved_at,resolution,created_at")
      .eq("needs_review", true)
      .order("created_at", { ascending: false })
      .limit(data.limit ?? 50);
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const adminResolveFraud = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; approve: boolean; note?: string }) => input)
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const row = await context.supabase
      .from("referral_fraud_signals")
      .select("referral_id")
      .eq("id", data.id)
      .maybeSingle();
    if (!row.data) throw new Error("Not found");
    await context.supabase
      .from("referral_fraud_signals")
      .update({
        needs_review: false,
        resolved_by: context.userId,
        resolved_at: new Date().toISOString(),
        resolution: data.approve ? "approved" : "rejected",
      })
      .eq("id", data.id);
    if (data.approve) {
      await context.supabase
        .from("referral_invites")
        .update({ invite_status: "signed_up" })
        .eq("id", row.data.referral_id);
      // Re-run qualification immediately.
      await evaluateInviteInternal(context.supabase, row.data.referral_id as string);
    } else {
      await context.supabase
        .from("referral_invites")
        .update({ invite_status: "rejected" })
        .eq("id", row.data.referral_id);
    }
    return { ok: true };
  });

export const adminGrantManualReward = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { userId: string; rewardType: string; rewardValue: Record<string, unknown>; note?: string }) => input,
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { error } = await context.supabase.from("referral_rewards").insert({
      user_id: data.userId,
      referral_id: null,
      reward_type: data.rewardType,
      reward_value: data.rewardValue as unknown as Record<string, string | number | boolean | null>,
      status: "granted",
      meta: { manual: true, note: data.note ?? null, granted_by: context.userId },
    });
    if (error) throw new Error(error.message);
    await logEvent(context.supabase, data.userId, "reward_granted", null, { manual: true, note: data.note });
    return { ok: true };
  });


export const adminUpdateCampaign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { key: string; name?: string; active?: boolean; rules?: Record<string, unknown>; rewards?: Record<string, unknown>; startsAt?: string | null; endsAt?: string | null }) => input,
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const payload: Record<string, unknown> = { key: data.key };
    if (data.name !== undefined) payload.name = data.name;
    if (data.active !== undefined) payload.active = data.active;
    if (data.rules !== undefined) payload.rules = data.rules;
    if (data.rewards !== undefined) payload.rewards = data.rewards;
    if (data.startsAt !== undefined) payload.starts_at = data.startsAt;
    if (data.endsAt !== undefined) payload.ends_at = data.endsAt;
    const { error } = await context.supabase.from("referral_campaigns").upsert(payload as never, { onConflict: "key" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminUpdateRewardCatalog = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { key: string; name?: string; description?: string; type?: string; value?: Record<string, unknown>; active?: boolean }) => input,
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const payload: Record<string, unknown> = { key: data.key };
    for (const k of ["name", "description", "type", "value", "active"] as const) {
      if (data[k] !== undefined) payload[k] = data[k];
    }
    const { error } = await context.supabase.from("reward_catalog").upsert(payload as never, { onConflict: "key" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context.supabase, context.userId);
    const [invites, rewards, fraud, events] = await Promise.all([
      context.supabase.from("referral_invites").select("invite_status"),
      context.supabase.from("referral_rewards").select("reward_type"),
      context.supabase.from("referral_fraud_signals").select("id", { count: "exact", head: true }).eq("needs_review", true),
      context.supabase.from("referral_events").select("name"),
    ]);
    const inv = (invites.data ?? []) as Array<{ invite_status: string }>;
    const ev = (events.data ?? []) as Array<{ name: string }>;
    const byStatus = inv.reduce<Record<string, number>>((acc, r) => {
      acc[r.invite_status] = (acc[r.invite_status] ?? 0) + 1;
      return acc;
    }, {});
    const funnel = {
      invite_sent: ev.filter((e) => e.name === "invite_sent").length,
      invite_clicked: ev.filter((e) => e.name === "invite_clicked").length,
      signup_started: ev.filter((e) => e.name === "signup_started").length,
      qualified_referral: ev.filter((e) => e.name === "qualified_referral").length,
      reward_granted: ev.filter((e) => e.name === "reward_granted").length,
    };
    return {
      totals: {
        invites: inv.length,
        rewards: (rewards.data ?? []).length,
        pendingFraud: fraud.count ?? 0,
      },
      byStatus,
      funnel,
      seasonKey: seasonKey(),
    };
  });

export const adminTopReferrers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { limit?: number }) => input)
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { data: rows } = await context.supabase
      .from("referral_progress")
      .select("user_id,qualified,rewarded,premium_days_earned,ai_credits_earned,current_level")
      .order("qualified", { ascending: false })
      .limit(data.limit ?? 50);
    return rows ?? [];
  });
