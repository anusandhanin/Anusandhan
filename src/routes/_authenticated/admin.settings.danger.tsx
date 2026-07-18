import { createFileRoute } from "@tanstack/react-router";
import { ComingSoonPanel } from "@/components/admin/coming-soon";

export const Route = createFileRoute("/_authenticated/admin/settings/danger")({
  head: () => ({ meta: [{ title: "Danger Zone — Admin" }, { name: "robots", content: "noindex" }] }),
  component: () => <ComingSoonPanel title="Danger Zone" description="Sensitive controls (super admin only) — coming soon." />,
});
