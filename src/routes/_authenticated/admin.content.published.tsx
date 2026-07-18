import { createFileRoute } from "@tanstack/react-router";
import { ComingSoonPanel } from "@/components/admin/coming-soon";

export const Route = createFileRoute("/_authenticated/admin/content/published")({
  head: () => ({ meta: [{ title: "Published — Admin" }, { name: "robots", content: "noindex" }] }),
  component: () => <ComingSoonPanel title="Published" description="Published catalogue filter — coming soon. See Assets for the full registry." />,
});
