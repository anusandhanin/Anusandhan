import { createFileRoute } from "@tanstack/react-router";
import { ComingSoonPanel } from "@/components/admin/coming-soon";

export const Route = createFileRoute("/_authenticated/admin/settings/profile")({
  head: () => ({ meta: [{ title: "Profile — Admin" }, { name: "robots", content: "noindex" }] }),
  component: () => <ComingSoonPanel title="Profile" description="Admin profile controls — coming soon." />,
});
