import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/admin-shell";
import { TabNav } from "@/components/admin/tab-nav";

export const Route = createFileRoute("/_authenticated/admin/users")({
  head: () => ({ meta: [{ title: "Users — Admin" }, { name: "robots", content: "noindex" }] }),
  component: UsersLayout,
});

function UsersLayout() {
  return (
    <AdminShell title="Users" description="People, roles, sessions, and audit trail.">
      <TabNav
        base="/admin/users"
        tabs={[
          { to: "", label: "Users", comingSoon: true },
          { to: "/roles", label: "Roles" },
          { to: "/sessions", label: "Sessions" },
          { to: "/invitations", label: "Invitations", comingSoon: true },
          { to: "/audit", label: "Audit Log" },
        ]}
      />
      <Outlet />
    </AdminShell>
  );
}
