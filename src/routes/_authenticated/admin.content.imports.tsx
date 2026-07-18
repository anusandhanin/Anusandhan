import { createFileRoute } from "@tanstack/react-router";
import { ComingSoonPanel } from "@/components/admin/coming-soon";

export const Route = createFileRoute("/_authenticated/admin/content/imports")({
  head: () => ({ meta: [{ title: "Imports — Admin" }, { name: "robots", content: "noindex" }] }),
  component: () => <ComingSoonPanel title="Imports" description="Bulk imports UI is being wired up." />,
});
