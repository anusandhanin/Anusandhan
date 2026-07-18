import { createFileRoute } from "@tanstack/react-router";
import { ComingSoonPanel } from "@/components/admin/coming-soon";

export const Route = createFileRoute("/_authenticated/admin/community/")({
  head: () => ({ meta: [{ title: "Community — Admin" }, { name: "robots", content: "noindex" }] }),
  component: () => <ComingSoonPanel title="Community" description="Overview snapshot — coming soon." />,
});
