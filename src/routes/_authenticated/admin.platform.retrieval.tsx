import { createFileRoute } from "@tanstack/react-router";
import { ComingSoonPanel } from "@/components/admin/coming-soon";

export const Route = createFileRoute("/_authenticated/admin/platform/retrieval")({
  head: () => ({ meta: [{ title: "Retrieval — Admin" }, { name: "robots", content: "noindex" }] }),
  component: () => <ComingSoonPanel title="Retrieval" crossLink={{ href: "/admin/ai/retrieval", label: "Open retrieval in AI Operations" }} />,
});
