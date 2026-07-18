import { createFileRoute } from "@tanstack/react-router";
import { ComingSoonPanel } from "@/components/admin/coming-soon";

export const Route = createFileRoute("/_authenticated/admin/ai/costs")({
  head: () => ({ meta: [{ title: "Costs — Admin" }, { name: "robots", content: "noindex" }] }),
  component: () => <ComingSoonPanel title="Costs" description="Detailed cost breakdown lives inside Health for now." />,
});
