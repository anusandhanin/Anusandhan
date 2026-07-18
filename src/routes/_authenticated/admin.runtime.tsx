import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/admin/runtime")({
  head: () => ({ meta: [{ title: "Redirecting…" }, { name: "robots", content: "noindex" }] }),
  beforeLoad: () => { throw redirect({ to: "/admin/platform/runtime", replace: true }); },
  component: () => null,
});
