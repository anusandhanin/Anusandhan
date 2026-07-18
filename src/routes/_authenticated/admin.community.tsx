import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/admin-shell";
import { TabNav } from "@/components/admin/tab-nav";

export const Route = createFileRoute("/_authenticated/admin/community")({
  head: () => ({ meta: [{ title: "Community — Admin" }, { name: "robots", content: "noindex" }] }),
  component: CommunityLayout,
});

function CommunityLayout() {
  return (
    <AdminShell title="Community" description="Referrals, ambassadors, campaigns, and beta cohorts.">
      <TabNav
        base="/admin/community"
        tabs={[
          { to: "", label: "Overview", comingSoon: true },
          { to: "/referrals", label: "Referrals" },
          { to: "/ambassadors", label: "Ambassadors", comingSoon: true },
          { to: "/campaigns", label: "Campaigns", comingSoon: true },
          { to: "/beta", label: "Beta" },
        ]}
      />
      <Outlet />
    </AdminShell>
  );
}
