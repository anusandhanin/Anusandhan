import { createFileRoute } from "@tanstack/react-router";
import { ComingSoonPanel } from "@/components/admin/coming-soon";

export const Route = createFileRoute("/_authenticated/admin/exams/syllabus")({
  head: () => ({ meta: [{ title: "Syllabus — Admin" }, { name: "robots", content: "noindex" }] }),
  component: () => <ComingSoonPanel title="Syllabus" description="Syllabus editor is coming next." />,
});
