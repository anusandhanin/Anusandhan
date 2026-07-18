import { createFileRoute } from "@tanstack/react-router";
import { ComingSoonPanel } from "@/components/admin/coming-soon";

export const Route = createFileRoute("/_authenticated/admin/ai/embeddings")({
  head: () => ({ meta: [{ title: "Embeddings — Admin" }, { name: "robots", content: "noindex" }] }),
  component: () => <ComingSoonPanel title="Embeddings" description="Embedding jobs and indexes — coming soon." />,
});
