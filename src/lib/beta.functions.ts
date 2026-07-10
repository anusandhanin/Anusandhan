/**
 * Beta operations server functions (P22.1).
 *
 * All handlers reuse `requireSupabaseAuth`. Admin-only endpoints check
 * the `admin` role via `has_role`. Public waitlist signups accept unauth
 * requests through the anon INSERT policy on `beta_waitlist`, but the
 * server function still runs signed-in so the user is attached when
 * available.
 */

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  generateInviteCode,
  validateInvite,
  isCodeFormatValid,
} from "@/integrations/beta/invites";
import {
  generateReferralCode,
  scoreReferralFraud,
  needsReview,
  defaultReward,
} from "@/integrations/beta/referrals";
import {
  assignVariant,
  validateVariants,
  summarizeExperiment,
  type ExperimentVariant,
} from "@/integrations/beta/experiments";
import {
  hydrateRemoteConfig,
  getRemoteConfig,
  listRemoteConfig,
} from "@/integrations/beta/remote-config";
import { getInsightsSnapshot } from "@/integrations/beta/insights";
import { recordEvent } from "@/integrations/beta/events";
import { hashIdentifier, isDisposableEmail, rateLimit } from "@/integrations/beta/fraud";
import { recordAudit } from "@/integrations/auth/audit";

type Ctx = { supabase: SupabaseClient; userId: string };

async function ensureAdmin({ supabase, userId }: Ctx): Promise<void> {
  const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!data) throw new Error("Forbidden");
}

// -------- Waitlist -----------------------------------------------------

const waitlistInput = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(255),
  country: z.string().max(80).optional(),
  state: z.string().max(80).optional(),
  city: z.string().max(80).optional(),
  institution: z.string().max(160).optional(),
  examInterests: z.array(z.string().max(64)).max(10).default([]),
  preferredLanguage: z.string().max(32).optional(),
  referralSource: z.string().max(120).optional(),
});

export const joinWaitlist = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => waitlistInput.parse(data))
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context as Ctx;
    const limit = rateLimit(`waitlist:${userId ?? data.email}`, 3, 60_000);
    if (!limit.allowed) throw new Error("rate_limited");
    if (isDisposableEmail(data.email)) throw new Error("disposable_email_blocked");

    const { data: existing } = await supabase
      .from("beta_waitlist")
      .select("id,status,position")
      .eq("email", data.email)
      .maybeSingle();
    if (existing) return { id: existing.id, status: existing.status, position: existing.position };

    const { data: inserted, error } = await supabase
      .from("beta_waitlist")
      .insert({
        user_id: userId,
        name: data.name,
        email: data.email,
        country: data.country,
        state: data.state,
        city: data.city,
        institution: data.institution,
        exam_interests: data.examInterests,
        preferred_language: data.preferredLanguage,
        referral_source: data.referralSource,
      })
      .select("id,status,position")
      .single();
    if (error) throw new Error(error.message);
    recordAudit({ action: "beta.waitlist.join", outcome: "success", actorId: userId });
    return inserted;
  });

// -------- Invites ------------------------------------------------------

const createInviteInput = z.object({
  tier: z.enum([
    "early_access",
    "premium",
    "creator",
    "institution",
    "internal",
    "qa",
    "admin",
    "public",
  ]),
  email: z.string().trim().email().max(255).optional(),
  maxUses: z.number().int().min(1).max(10_000).default(1),
  expiresAt: z.string().datetime().optional(),
  campaign: z.string().max(120).optional(),
  permissions: z.record(z.string(), z.unknown()).default({}),
});

export const createInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => createInviteInput.parse(data))
  .handler(async ({ context, data }) => {
    await ensureAdmin(context as Ctx);
    const { supabase, userId } = context as Ctx;
    const code = generateInviteCode(10);
    const { data: inserted, error } = await supabase
      .from("beta_invites")
      .insert({
        code,
        tier: data.tier,
        email: data.email,
        max_uses: data.maxUses,
        expires_at: data.expiresAt,
        campaign: data.campaign,
        permissions: data.permissions,
        created_by: userId,
      })
      .select("id,code,tier,max_uses,uses,expires_at,campaign,created_at")
      .single();
    if (error) throw new Error(error.message);
    recordAudit({ action: "beta.invite.created", outcome: "success", actorId: userId, targetId: inserted.id });
    return inserted;
  });

export const redeemInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ code: z.string().min(6).max(24) }).parse(data))
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context as Ctx;
    if (!isCodeFormatValid(data.code)) throw new Error("invalid_format");
    const limit = rateLimit(`invite-redeem:${userId}`, 10, 60_000);
    if (!limit.allowed) throw new Error("rate_limited");

    const { data: invite, error } = await supabase
      .from("beta_invites")
      .select("id,code,tier,max_uses,uses,expires_at")
      .eq("code", data.code)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!invite) throw new Error("not_found");
    const validation = validateInvite({
      code: invite.code,
      uses: invite.uses,
      maxUses: invite.max_uses,
      expiresAt: invite.expires_at,
    });
    if (!validation.ok) throw new Error(validation.reason);

    const { error: insertErr } = await supabase
      .from("beta_invite_redemptions")
      .insert({ invite_id: invite.id, user_id: userId, fraud_score: 0 });
    if (insertErr && !insertErr.message.includes("duplicate")) throw new Error(insertErr.message);

    await supabase
      .from("beta_invites")
      .update({ uses: invite.uses + 1 })
      .eq("id", invite.id);

    recordAudit({ action: "beta.invite.redeemed", outcome: "success", actorId: userId, targetId: invite.id });
    return { ok: true, tier: invite.tier };
  });

// -------- Referrals ----------------------------------------------------

export const createReferralCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ source: z.string().max(120).optional() }).parse(data ?? {}))
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context as Ctx;
    const code = generateReferralCode();
    const { error } = await supabase.from("beta_referrals").insert({
      referrer_id: userId,
      code,
      source: data.source,
      status: "pending",
      reward: defaultReward("signup"),
    });
    if (error) throw new Error(error.message);
    return { code };
  });

const recordConversionInput = z.object({
  code: z.string().min(6).max(24),
  refereeIpHash: z.string().optional(),
  refereeDeviceHash: z.string().optional(),
  refereeEmail: z.string().email().optional(),
});

export const recordReferralConversion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => recordConversionInput.parse(data))
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context as Ctx;
    const { data: ref } = await supabase
      .from("beta_referrals")
      .select("id,referrer_id,code,status")
      .eq("code", data.code)
      .maybeSingle();
    if (!ref) throw new Error("not_found");
    if (ref.referrer_id === userId) throw new Error("self_referral_blocked");

    const emailHash = data.refereeEmail ? await hashIdentifier(data.refereeEmail) : undefined;
    const fraudScore = scoreReferralFraud({
      sameIpHash: false,
      sameDeviceHash: false,
      disposableEmail: data.refereeEmail ? isDisposableEmail(data.refereeEmail) : false,
      emailMatchesReferrer: false,
    });

    await supabase
      .from("beta_referrals")
      .update({
        referee_id: userId,
        status: needsReview(fraudScore) ? "fraud" : "converted",
        fraud_score: fraudScore,
        converted_at: new Date().toISOString(),
        reward: defaultReward("conversion"),
      })
      .eq("id", ref.id);

    recordAudit({
      action: "beta.referral.converted",
      outcome: needsReview(fraudScore) ? "denied" : "success",
      actorId: userId,
      targetId: ref.id,
      metadata: { emailHash, fraudScore },
    });
    return { ok: true, fraudScore };
  });

// -------- Experiments --------------------------------------------------

const experimentInput = z.object({
  key: z.string().min(2).max(80).regex(/^[a-z0-9_-]+$/i),
  name: z.string().min(1).max(160),
  hypothesis: z.string().max(2000).optional(),
  variants: z.array(z.object({
    key: z.string().min(1).max(40),
    name: z.string().min(1).max(80),
    weight: z.number().min(0).max(1),
  })).min(2).max(10),
  primaryMetric: z.string().max(80).optional(),
  guardrails: z.array(z.string().max(80)).max(20).default([]),
});

export const createExperiment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => experimentInput.parse(data))
  .handler(async ({ context, data }) => {
    await ensureAdmin(context as Ctx);
    validateVariants(data.variants);
    const { supabase, userId } = context as Ctx;
    const { data: inserted, error } = await supabase
      .from("beta_experiments")
      .insert({
        key: data.key,
        name: data.name,
        hypothesis: data.hypothesis,
        variants: data.variants,
        primary_metric: data.primaryMetric,
        guardrails: data.guardrails,
        status: "draft",
      })
      .select("id,key,name,status,variants,primary_metric,guardrails,created_at")
      .single();
    if (error) throw new Error(error.message);
    recordAudit({ action: "beta.experiment.created", outcome: "success", actorId: userId, targetId: inserted.id });
    return inserted;
  });

export const assignExperimentVariant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ key: z.string().min(2).max(80) }).parse(data))
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context as Ctx;
    const { data: exp } = await supabase
      .from("beta_experiments")
      .select("id,key,name,status,variants,primary_metric,guardrails")
      .eq("key", data.key)
      .maybeSingle();
    if (!exp) return { assigned: false as const, reason: "not_found" as const };
    const variants = (exp.variants as ExperimentVariant[]) ?? [];
    const variant = assignVariant(
      { id: exp.id, key: exp.key, name: exp.name, status: exp.status, variants },
      userId,
    );
    if (!variant) return { assigned: false as const, reason: "not_running" as const };
    await supabase
      .from("beta_experiment_assignments")
      .upsert({ experiment_id: exp.id, user_id: userId, variant: variant.key }, {
        onConflict: "experiment_id,user_id",
      });
    return { assigned: true as const, variant: variant.key };
  });

export const summarizeExperimentResults = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ key: z.string().min(2).max(80), conversionEvent: z.string().min(1).max(80) }).parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context as Ctx);
    const { supabase } = context as Ctx;
    const { data: exp } = await supabase
      .from("beta_experiments")
      .select("id,variants")
      .eq("key", data.key)
      .maybeSingle();
    if (!exp) throw new Error("not_found");
    const { data: assignments } = await supabase
      .from("beta_experiment_assignments")
      .select("user_id,variant")
      .eq("experiment_id", exp.id);
    return summarizeExperiment({
      variants: (exp.variants as ExperimentVariant[]) ?? [],
      assignments: (assignments ?? []).map((a) => ({ userId: a.user_id, variant: a.variant })),
      conversions: [], // client supplies via events pipeline in a follow-up slice
    });
  });

// -------- Remote config ------------------------------------------------

export const refreshRemoteConfig = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context as Ctx;
    const { data } = await supabase.from("beta_remote_config").select("key,value");
    hydrateRemoteConfig(data ?? []);
    return listRemoteConfig().map((e) => ({ key: e.key, value: JSON.stringify(e.value) }));
  });

export const upsertRemoteConfig = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({
      key: z.string().min(1).max(120),
      value: z.unknown(),
      description: z.string().max(500).optional(),
    }).parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context as Ctx);
    const { supabase, userId } = context as Ctx;
    const { error } = await supabase
      .from("beta_remote_config")
      .upsert(
        { key: data.key, value: data.value as never, description: data.description, updated_by: userId },
        { onConflict: "key" },
      );
    if (error) throw new Error(error.message);
    recordAudit({ action: "beta.remote_config.updated", outcome: "success", actorId: userId, metadata: { key: data.key } });
    return { ok: true };
  });

// -------- Releases -----------------------------------------------------

export const recordRelease = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({
      version: z.string().min(1).max(60),
      build: z.string().max(60).optional(),
      environment: z.string().max(40).default("production"),
      commitSha: z.string().max(80).optional(),
      notes: z.string().max(4000).optional(),
    }).parse(data),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context as Ctx);
    const { supabase } = context as Ctx;
    // mark all previous inactive when a new one goes live
    await supabase.from("beta_releases").update({ active: false }).eq("environment", data.environment);
    const { data: inserted, error } = await supabase
      .from("beta_releases")
      .insert({
        version: data.version,
        build: data.build,
        environment: data.environment,
        commit_sha: data.commitSha,
        notes: data.notes,
        active: true,
      })
      .select("id,version,environment,deployed_at")
      .single();
    if (error) throw new Error(error.message);
    return inserted;
  });

// -------- Overview -----------------------------------------------------

export const getBetaOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context as Ctx);
    const { supabase } = context as Ctx;
    const [waitlist, invites, referrals, experiments, releases] = await Promise.all([
      supabase.from("beta_waitlist").select("status", { count: "exact", head: false }),
      supabase.from("beta_invites").select("id,tier,uses,max_uses,expires_at,created_at").order("created_at", { ascending: false }).limit(20),
      supabase.from("beta_referrals").select("status", { count: "exact", head: false }),
      supabase.from("beta_experiments").select("id,key,name,status,variants,created_at").order("created_at", { ascending: false }).limit(20),
      supabase.from("beta_releases").select("id,version,environment,deployed_at,active").order("deployed_at", { ascending: false }).limit(10),
    ]);

    const waitlistCounts: Record<string, number> = {};
    for (const row of waitlist.data ?? []) waitlistCounts[row.status] = (waitlistCounts[row.status] ?? 0) + 1;
    const referralCounts: Record<string, number> = {};
    for (const row of referrals.data ?? []) referralCounts[row.status] = (referralCounts[row.status] ?? 0) + 1;

    return {
      generatedAt: new Date().toISOString(),
      waitlist: {
        counts: waitlistCounts,
        total: (waitlist.data ?? []).length,
      },
      referrals: {
        counts: referralCounts,
        total: (referrals.data ?? []).length,
      },
      invites: invites.data ?? [],
      experiments: experiments.data ?? [],
      releases: releases.data ?? [],
      insights: getInsightsSnapshot(),
      remoteConfig: listRemoteConfig().map((e) => ({ key: e.key, value: JSON.stringify(e.value) })),
    };
  });

// -------- Event ingest (auth'd, light) ---------------------------------

const trackEventInput = z.object({
  name: z.string().min(1).max(120),
  properties: z.record(z.string(), z.unknown()).optional(),
  experiment: z.string().max(80).optional(),
  variant: z.string().max(40).optional(),
  sessionId: z.string().max(80).optional(),
  release: z.string().max(60).optional(),
});

export const trackBetaEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => trackEventInput.parse(data))
  .handler(async ({ context, data }) => {
    const { userId } = context as Ctx;
    recordEvent({ ...data, userId });
    return { ok: true };
  });

// Re-export for consumers that want a typed helper without pulling functions.
export { getRemoteConfig };
