import { createFileRoute } from "@tanstack/react-router";
import { ComingSoonPanel } from "@/components/admin/coming-soon";

export const Route = createFileRoute("/_authenticated/admin/community/campaigns")({
  head: () => ({ meta: [{ title: "Campaigns — Admin" }, { name: "robots", content: "noindex" }] }),
  component: () => <ComingSoonPanel title="Campaigns" description="Growth campaigns — coming soon." />,
});
