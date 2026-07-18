import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/admin-shell";
import { TabNav } from "@/components/admin/tab-nav";

export const Route = createFileRoute("/_authenticated/admin/platform")({
  head: () => ({ meta: [{ title: "Platform — Admin" }, { name: "robots", content: "noindex" }] }),
  component: PlatformLayout,
});

function PlatformLayout() {
  return (
    <AdminShell title="Platform" description="Runtime, storage, workers, and observability.">
      <TabNav
        base="/admin/platform"
        tabs={[
          { to: "/health", label: "Health" },
          { to: "/runtime", label: "Runtime" },
          { to: "/storage", label: "Storage" },
          { to: "/diagnostics", label: "Diagnostics" },
          { to: "/workers", label: "Workers", comingSoon: true },
          { to: "/retrieval", label: "Retrieval" },
          { to: "/ocr", label: "OCR" },
          { to: "/flags", label: "Feature Flags", comingSoon: true },
          { to: "/logs", label: "Logs", comingSoon: true },
        ]}
      />
      <Outlet />
    </AdminShell>
  );
}
