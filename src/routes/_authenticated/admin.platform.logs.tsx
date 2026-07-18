import { createFileRoute } from "@tanstack/react-router";
import { ComingSoonPanel } from "@/components/admin/coming-soon";

export const Route = createFileRoute("/_authenticated/admin/platform/logs")({
  head: () => ({ meta: [{ title: "Logs — Admin" }, { name: "robots", content: "noindex" }] }),
  component: () => <ComingSoonPanel title="Logs" description="Structured logs viewer — coming soon." />,
});
