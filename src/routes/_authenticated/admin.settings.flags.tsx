import { createFileRoute } from "@tanstack/react-router";
import { ComingSoonPanel } from "@/components/admin/coming-soon";

export const Route = createFileRoute("/_authenticated/admin/settings/flags")({
  head: () => ({ meta: [{ title: "Feature Flags — Admin" }, { name: "robots", content: "noindex" }] }),
  component: () => <ComingSoonPanel title="Feature Flags" description="Personal feature-flag overrides — coming soon." />,
});
