import { createFileRoute } from "@tanstack/react-router";
import { ComingSoonPanel } from "@/components/admin/coming-soon";

export const Route = createFileRoute("/_authenticated/admin/ai/models")({
  head: () => ({ meta: [{ title: "Models — Admin" }, { name: "robots", content: "noindex" }] }),
  component: () => <ComingSoonPanel title="Models" description="Per-model routing and overrides — coming soon." />,
});
