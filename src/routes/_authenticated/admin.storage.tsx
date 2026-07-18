import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/admin/storage")({
  head: () => ({ meta: [{ title: "Redirecting…" }, { name: "robots", content: "noindex" }] }),
  beforeLoad: () => { throw redirect({ to: "/admin/platform/storage", replace: true }); },
  component: () => null,
});
