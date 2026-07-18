import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

/**
 * `/admin` layout route.
 *
 * SINGLE source of authorization for the entire `/admin/*` subtree. Loads
 * the caller's admin role once, exposes `isAdmin: true` via route context,
 * and renders `<Outlet />` so child routes mount without repeating the
 * `user_roles` lookup. Non-admins are sent to `/access-denied` (preserving
 * the requested URL for debugging) instead of a silent bounce to
 * `/dashboard`.
 */
export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Admin — Anusandhan" }, { name: "robots", content: "noindex" }] }),
  beforeLoad: async ({ context, location }) => {
    const userId = (context as { user?: { id?: string } }).user?.id;
    if (!userId) throw redirect({ to: "/auth" });
    const { data } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    if (!data) {
      throw redirect({
        to: "/access-denied",
        search: { from: location.href, required: "admin" },
      });
    }
    return { isAdmin: true as const };
  },
  component: () => <Outlet />,
});
