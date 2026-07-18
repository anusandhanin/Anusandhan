import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * Legacy `/admin-console` — permanently redirects to `/admin`.
 *
 * The dedicated admin console UI has been folded into the main `/admin`
 * surface. This route no longer performs its own role check; the parent
 * `/admin` layout owns the gate, so admins land on the panel and
 * non-admins get the standard non-admin redirect from there.
 */
export const Route = createFileRoute("/_authenticated/admin-console")({
  head: () => ({ meta: [{ title: "Admin Console — Anusandhan" }, { name: "robots", content: "noindex" }] }),
  beforeLoad: () => {
    throw redirect({ to: "/admin", replace: true });
  },
  component: () => null,
});
