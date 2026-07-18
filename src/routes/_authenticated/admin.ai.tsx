import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/admin-shell";
import { TabNav } from "@/components/admin/tab-nav";

export const Route = createFileRoute("/_authenticated/admin/ai")({
  head: () => ({ meta: [{ title: "AI Operations — Admin" }, { name: "robots", content: "noindex" }] }),
  component: AiLayout,
});

function AiLayout() {
  return (
    <AdminShell title="AI Operations" description="Provider health, models, embeddings, retrieval, and cost.">
      <TabNav
        base="/admin/ai"
        tabs={[
          { to: "/health", label: "Health" },
          { to: "/models", label: "Models", comingSoon: true },
          { to: "/embeddings", label: "Embeddings", comingSoon: true },
          { to: "/retrieval", label: "Retrieval" },
          { to: "/costs", label: "Costs", comingSoon: true },
        ]}
      />
      <Outlet />
    </AdminShell>
  );
}
