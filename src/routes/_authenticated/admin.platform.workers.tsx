import { createFileRoute } from "@tanstack/react-router";
import { ComingSoonPanel } from "@/components/admin/coming-soon";

export const Route = createFileRoute("/_authenticated/admin/platform/workers")({
  head: () => ({ meta: [{ title: "Workers — Admin" }, { name: "robots", content: "noindex" }] }),
  component: () => <ComingSoonPanel title="Workers" description="Background worker inventory — coming soon." />,
});
