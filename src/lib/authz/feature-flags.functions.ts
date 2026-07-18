/**
 * Centralized feature-flag system.
 *
 * Flags live in `admin_feature_flags`. Reads are cheap and available to any
 * authenticated user; writes require `system.feature_flags.write` (super_admin).
 * Every mutation is recorded in `admin_security_events` for observability.
 *
 * Combine with capabilities: a feature that touches Ask Raman Beta should
 * both check `flag('ask_raman_beta')` AND require the appropriate capability
 * when its surface is admin-only. Frontend visibility is NEVER sufficient —
 * every gated feature must revalidate server-side.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildAuthzContext, requireCap, logSecurityEvent } from "@/lib/authz/server";

export type FeatureFlagKey =
  | "ask_raman_beta"
  | "learning_graph"
  | "mock_studio_ai"
  | "ocr_pipeline"
  | "payments"
  | "analytics_v2"
  | "impersonation";

export interface FeatureFlag {
  key: FeatureFlagKey;
  enabled: boolean;
  description: string | null;
  updatedAt: string;
  updatedBy: string | null;
}

export const listFeatureFlags = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<FeatureFlag[]> => {
    const ctx = context as { supabase: SupabaseClient; userId: string };
    const { data, error } = await ctx.supabase
      .from("admin_feature_flags")
      .select("key,enabled,description,updated_at,updated_by")
      .order("key");
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => ({
      key: r.key as FeatureFlagKey,
      enabled: r.enabled,
      description: r.description,
      updatedAt: r.updated_at,
      updatedBy: r.updated_by,
    }));
  });

export const setFeatureFlag = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { key: FeatureFlagKey; enabled: boolean }) => {
    if (!input?.key || typeof input.enabled !== "boolean") throw new Error("key/enabled required");
    return input;
  })
  .handler(async ({ context, data }) => {
    const authz = await buildAuthzContext(context as { supabase: SupabaseClient; userId: string });
    await requireCap(authz, "system.feature_flags.write");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("admin_feature_flags")
      .update({ enabled: data.enabled, updated_by: authz.ctx.userId, updated_at: new Date().toISOString() })
      .eq("key", data.key);
    if (error) throw new Error(error.message);
    await logSecurityEvent(authz, "forbidden", { note: "feature_flag_change", key: data.key, enabled: data.enabled });
    return { ok: true as const };
  });

/** Server-side flag check helper. Use inside protected server fns. */
export async function isFeatureEnabled(
  ctx: { supabase: SupabaseClient },
  key: FeatureFlagKey,
): Promise<boolean> {
  const { data } = await ctx.supabase
    .from("admin_feature_flags")
    .select("enabled")
    .eq("key", key)
    .maybeSingle();
  return Boolean(data?.enabled);
}
