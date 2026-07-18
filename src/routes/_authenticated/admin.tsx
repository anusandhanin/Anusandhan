import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

/**
 * `/admin` layout route.
 *
 * Owns the admin role gate for the entire `/admin/*` subtree, and renders
 * `<Outlet />` so nested routes (`/admin/studio`, `/admin/users`,
 * `/admin/content`, etc.) actually mount. The panel UI previously lived
 * here has moved to `admin.index.tsx` so it renders only at `/admin` exact.
 */
export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Admin — Anusandhan" }] }),
  beforeLoad: async ({ context }) => {
    const userId = (context as { user?: { id?: string } }).user?.id;
    if (!userId) throw redirect({ to: "/auth" });
    const { data } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    if (!data) throw redirect({ to: "/dashboard" });
  },
  component: () => <Outlet />,
});
