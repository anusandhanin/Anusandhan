import { createFileRoute } from "@tanstack/react-router";
import { ComingSoonPanel } from "@/components/admin/coming-soon";

export const Route = createFileRoute("/_authenticated/admin/exams/")({
  head: () => ({ meta: [{ title: "Exams — Admin" }, { name: "robots", content: "noindex" }] }),
  component: () => <ComingSoonPanel title="Exams" description="Exam registry UI is on the roadmap." />,
});
