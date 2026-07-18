import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/admin-shell";
import { TabNav } from "@/components/admin/tab-nav";

export const Route = createFileRoute("/_authenticated/admin/content")({
  head: () => ({ meta: [{ title: "Content — Admin" }, { name: "robots", content: "noindex" }] }),
  component: ContentLayout,
});

function ContentLayout() {
  return (
    <AdminShell title="Content" description="Draft, review, and publish learning material.">
      <TabNav
        base="/admin/content"
        tabs={[
          { to: "/draft", label: "Draft" },
          { to: "/review", label: "Review" },
          { to: "/published", label: "Published", comingSoon: true },
          { to: "/ocr", label: "OCR" },
          { to: "/imports", label: "Imports", comingSoon: true },
          { to: "/assets", label: "Assets" },
        ]}
      />
      <Outlet />
    </AdminShell>
  );
}
