import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/admin-shell";
import { TabNav } from "@/components/admin/tab-nav";

export const Route = createFileRoute("/_authenticated/admin/analytics")({
  head: () => ({ meta: [{ title: "Analytics — Admin" }, { name: "robots", content: "noindex" }] }),
  component: AnalyticsLayout,
});

function AnalyticsLayout() {
  return (
    <AdminShell title="Analytics" description="Product, feedback, and outbound notifications.">
      <TabNav
        base="/admin/analytics"
        tabs={[
          { to: "/product", label: "Product" },
          { to: "/feedback", label: "Feedback" },
          { to: "/notifications", label: "Notifications" },
        ]}
      />
      <Outlet />
    </AdminShell>
  );
}
