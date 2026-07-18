import { createFileRoute } from "@tanstack/react-router";
import { ComingSoonPanel } from "@/components/admin/coming-soon";

export const Route = createFileRoute("/_authenticated/admin/community/ambassadors")({
  head: () => ({ meta: [{ title: "Ambassadors — Admin" }, { name: "robots", content: "noindex" }] }),
  component: () => <ComingSoonPanel title="Ambassadors" description="Ambassadors program panel — coming soon." />,
});
