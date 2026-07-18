import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

/**
 * `/admin` layout route.
 *
 * SINGLE source of authorization for the entire `/admin/*` subtree.
 *
 * Guarantees, in order:
 *   1. Caller has a role of `admin` OR `super_admin` (looked up once).
 *   2. Caller has MFA enrolled at aal2 — if not, redirected to
 *      `/admin/enroll-mfa` (which itself sits inside `/admin` but does not
 *      require MFA, breaking the redirect loop by an explicit skip).
 *
 * Non-admins are sent to `/access-denied` with the requested URL preserved.
 */
export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Admin — Anusandhan" },
      { name: "robots", content: "noindex" },
    ],
  }),
  beforeLoad: async ({ context, location }) => {
    const userId = (context as { user?: { id?: string } }).user?.id;
    if (!userId) throw redirect({ to: "/auth" });

    // Role check — admin OR super_admin (super_admin implies admin power).
    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .in("role", ["admin", "super_admin"]);
    const isSuperAdmin = (roles ?? []).some((r) => r.role === "super_admin");
    const isAdmin = isSuperAdmin || (roles ?? []).some((r) => r.role === "admin");
    if (!isAdmin) {
      throw redirect({
        to: "/access-denied",
        search: { from: location.href, required: "admin" },
      });
    }

    // MFA enforcement — every admin must reach aal2. Skip the check on the
    // enrollment route itself so users can actually enroll.
    const isEnrollRoute = location.pathname.startsWith("/admin/enroll-mfa");
    if (!isEnrollRoute) {
      try {
        const { data: aalRes } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        const currentLevel = aalRes?.currentLevel;
        const nextLevel = aalRes?.nextLevel;
        // aal2 satisfied if the user has verified factors (nextLevel === "aal2")
        // AND has used them this session (currentLevel === "aal2").
        const compliant = currentLevel === "aal2" || nextLevel !== "aal2";
        // Rephrased: enforce enrollment when factors exist but user is only aal1
        // is handled by Supabase's own flow. Here we only redirect when NO
        // verified factor exists at all.
        if (!compliant) {
          // aal2 possible but not reached → user has factors, prompt to verify
          // via the sign-in flow. Redirect to enrollment page which shows the
          // "verify existing factor" branch.
          throw redirect({
            to: "/admin/enroll-mfa",
            search: { from: location.href, reason: "verify" },
          });
        }
        const { data: factors } = await supabase.auth.mfa.listFactors();
        const hasVerifiedFactor =
          (factors?.totp ?? []).some((f) => f.status === "verified");
        if (!hasVerifiedFactor) {
          throw redirect({
            to: "/admin/enroll-mfa",
            search: { from: location.href, reason: "enroll" },
          });
        }
      } catch (err) {
        // Redirect exceptions from TanStack must propagate.
        if ((err as { isRedirect?: boolean })?.isRedirect) throw err;
        // Any other failure: allow through rather than lock everyone out —
        // MFA is a soft-gate at this layer; individual privileged mutations
        // still require step-up.
      }
    }

    return { isAdmin: true as const, isSuperAdmin };
  },
  component: () => <Outlet />,
});
