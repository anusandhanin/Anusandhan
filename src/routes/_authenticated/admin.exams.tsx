import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/admin-shell";
import { TabNav } from "@/components/admin/tab-nav";

export const Route = createFileRoute("/_authenticated/admin/exams")({
  head: () => ({ meta: [{ title: "Exams — Admin" }, { name: "robots", content: "noindex" }] }),
  component: ExamsLayout,
});

function ExamsLayout() {
  return (
    <AdminShell title="Exams" description="Exams, syllabus, PYQs, and review queue.">
      <TabNav
        base="/admin/exams"
        tabs={[
          { to: "", label: "Exams", comingSoon: true },
          { to: "/syllabus", label: "Syllabus", comingSoon: true },
          { to: "/pyqs", label: "PYQs" },
          { to: "/review", label: "Review" },
          { to: "/analytics", label: "Analytics", comingSoon: true },
        ]}
      />
      <Outlet />
    </AdminShell>
  );
}
