import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/admin/exams/")({
  head: () => ({ meta: [{ title: "Redirecting…" }, { name: "robots", content: "noindex" }] }),
  beforeLoad: () => { throw redirect({ to: "/admin/exams/pyqs", replace: true }); },
  component: () => null,
});
