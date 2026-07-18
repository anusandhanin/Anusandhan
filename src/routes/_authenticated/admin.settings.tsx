import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/admin-shell";
import { TabNav } from "@/components/admin/tab-nav";

export const Route = createFileRoute("/_authenticated/admin/settings")({
  head: () => ({ meta: [{ title: "Admin Settings" }, { name: "robots", content: "noindex" }] }),
  component: SettingsLayout,
});

function SettingsLayout() {
  return (
    <AdminShell title="Settings" description="Your admin profile, MFA, feature flags, and danger zone.">
      <TabNav
        base="/admin/settings"
        tabs={[
          { to: "/profile", label: "Profile", comingSoon: true },
          { to: "/mfa", label: "MFA" },
          { to: "/flags", label: "Feature Flags", comingSoon: true },
          { to: "/danger", label: "Danger", comingSoon: true },
        ]}
      />
      <Outlet />
    </AdminShell>
  );
}
