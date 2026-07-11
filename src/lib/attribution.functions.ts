/**
 * P23.1 attribution & landing server functions.
 *
 * - getInviterByCode: public read via SECURITY DEFINER helper.
 * - recordLandingEvent: anon-safe telemetry (view/click/cta_*).
 * - consumeAttribution: auth-gated, called after signup to persist attribution.
 * - getAttributionStatus: auth-gated, returns current user's attribution.
 * - recordShareEvent: auth-gated, tags outbound share channel.
 */

import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { hashIdentifier } from "@/integrations/beta/fraud";
import type { Database } from "@/integrations/supabase/types";
import { parseChannel } from "@/integrations/referrals";

function serverPublic() {
  return createClient<Database>(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    {
      auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    },
  );
}

export interface InviterPublic {
  code: string;
  displayName: string | null;
  avatarUrl: string | null;
  ambassadorLevel: string;
  qualifiedReferrals: number;
  institutionName: string | null;
}

export const getInviterByCode = createServerFn({ method: "GET" })
  .inputValidator((input: { code: string }) => {
    if (!input?.code || typeof input.code !== "string" || input.code.length > 32) {
      throw new Error("Invalid code");
    }
    return { code: input.code };
  })
  .handler(async ({ data }): Promise<InviterPublic | null> => {
    const supabase = serverPublic();
    const { data: rows, error } = await supabase.rpc("get_inviter_public", {
      _code: data.code,
    });
    if (error || !rows || (Array.isArray(rows) && rows.length === 0)) return null;
    const row = Array.isArray(rows) ? rows[0] : rows;
    return {
      code: data.code,
      displayName: (row as { display_name: string | null }).display_name,
      avatarUrl: (row as { avatar_url: string | null }).avatar_url,
      ambassadorLevel: (row as { ambassador_level: string }).ambassador_level,
      qualifiedReferrals:
        (row as { qualified_referrals: number }).qualified_referrals ?? 0,
      institutionName: (row as { institution_name: string | null }).institution_name,
    };
  });

export const recordLandingEvent = createServerFn({ method: "POST" })
  .inputValidator(
    (input: {
      code: string;
      event: "view" | "click" | "cta_join" | "cta_signup";
      visitorSeed?: string;
      utm_source?: string;
      utm_medium?: string;
      utm_campaign?: string;
    }) => input,
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const visitorHash = data.visitorSeed
      ? await hashIdentifier(data.visitorSeed)
      : null;
    await supabaseAdmin.from("referral_landing_events").insert({
      referral_code: data.code,
      event: data.event,
      visitor_hash: visitorHash,
      utm_source: data.utm_source ?? null,
      utm_medium: data.utm_medium ?? null,
      utm_campaign: data.utm_campaign ?? null,
      metadata: {},
    });
    return { ok: true };
  });

export const consumeAttribution = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      code: string;
      visitorSeed?: string;
      source?: string;
      utm_source?: string;
      utm_medium?: string;
      utm_campaign?: string;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    // First-write-wins: skip if user already has an attribution.
    const existing = await supabase
      .from("referral_attributions")
      .select("id")
      .eq("converted_user_id", userId)
      .maybeSingle();
    if (existing.data) return { attributed: false, reason: "already_attributed" };

    const visitorHash = data.visitorSeed
      ? await hashIdentifier(data.visitorSeed)
      : await hashIdentifier(userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const now = new Date().toISOString();
    const { error } = await supabaseAdmin.from("referral_attributions").insert({
      referral_code: data.code,
      visitor_hash: visitorHash,
      source: data.source ?? null,
      utm_source: data.utm_source ?? null,
      utm_medium: data.utm_medium ?? null,
      utm_campaign: data.utm_campaign ?? null,
      first_seen_at: now,
      converted_user_id: userId,
      converted_at: now,
    });
    if (error) throw error;
    return { attributed: true };
  });

export const getAttributionStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data } = await supabase
      .from("referral_attributions")
      .select("referral_code, converted_at, source, utm_source, utm_medium, utm_campaign")
      .eq("converted_user_id", userId)
      .maybeSingle();
    return data
      ? {
          attributed: true as const,
          code: data.referral_code as string,
          convertedAt: data.converted_at as string,
          source: data.source as string | null,
          utm: {
            source: data.utm_source as string | null,
            medium: data.utm_medium as string | null,
            campaign: data.utm_campaign as string | null,
          },
        }
      : { attributed: false as const };
  });

export const recordShareEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { code: string; channel: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await supabase.from("referral_share_events").insert({
      user_id: userId,
      referral_code: data.code,
      channel: parseChannel(data.channel),
    });
    return { ok: true };
  });
