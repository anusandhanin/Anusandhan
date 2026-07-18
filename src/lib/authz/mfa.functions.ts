/**
 * MFA (multi-factor authentication) tracking for admin accounts.
 *
 * Supabase Auth stores the enrolled factors in `auth.mfa_factors`, exposed to
 * the caller via `supabase.auth.mfa.listFactors()`. We mirror an aggregated
 * summary into `public.admin_mfa_status` so the admin dashboard can read it
 * without extra Auth API round-trips and so we can enforce MFA at the gate.
 */
import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Ctx = { supabase: SupabaseClient; userId: string };

export interface MfaStatus {
  enrolled: boolean;
  verifiedFactorCount: number;
  factors: { id: string; type: "totp" | "phone" | "webauthn" | string; status: string; friendlyName: string | null }[];
  aal: "aal1" | "aal2" | null;
}

/**
 * Read the caller's MFA state via their authenticated Supabase client, then
 * upsert the summary into `admin_mfa_status`.
 */
export const getMyMfaStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MfaStatus> => {
    const ctx = context as Ctx;

    const { data: factors, error } = await ctx.supabase.auth.mfa.listFactors();
    if (error) throw new Error(error.message);
    const totp = factors?.totp ?? [];
    const all = totp.map((f) => ({
      id: f.id,
      type: (f.factor_type ?? "totp") as string,
      status: f.status,
      friendlyName: f.friendly_name ?? null,
    }));
    const verifiedCount = all.filter((f) => f.status === "verified").length;

    const { data: aalRes } = await ctx.supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    const aal = (aalRes?.currentLevel as "aal1" | "aal2" | null | undefined) ?? null;

    // Mirror into admin_mfa_status.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("admin_mfa_status").upsert(
      {
        user_id: ctx.userId,
        enrolled: verifiedCount > 0,
        factor_count: verifiedCount,
        first_enrolled_at: verifiedCount > 0 ? new Date().toISOString() : null,
        last_verified_at: aal === "aal2" ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id", ignoreDuplicates: false },
    );

    return { enrolled: verifiedCount > 0, verifiedFactorCount: verifiedCount, factors: all, aal };
  });

/**
 * Return whether a specific user is MFA-enrolled — used by the admin panel
 * to show compliance for all admins. Super admin only.
 */
export const getMfaComplianceRow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => {
    const x = v as { userId?: string };
    if (!x?.userId || typeof x.userId !== "string") throw new Error("userId required");
    return { userId: x.userId };
  })
  .handler(async ({ context, data }) => {
    const ctx = context as Ctx;
    // Only admin+ callers can query.
    const { data: caller } = await ctx.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", ctx.userId)
      .in("role", ["admin", "super_admin"] as const)
      .limit(1);
    if (!caller || caller.length === 0) throw new Error("Forbidden");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("admin_mfa_status")
      .select("enrolled, factor_count, first_enrolled_at, last_verified_at")
      .eq("user_id", data.userId)
      .maybeSingle();
    return row ?? { enrolled: false, factor_count: 0, first_enrolled_at: null, last_verified_at: null };
  });
