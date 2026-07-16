import { createFileRoute } from "@tanstack/react-router";
import { RamanDashboard } from "@/components/raman/dashboard";

export const Route = createFileRoute("/_authenticated/raman/")({
  head: () => ({ meta: [{ title: "Raman Dashboard — Anusandhan" }] }),
  component: RamanDashboardPage,
});

function RamanDashboardPage() {
  return <RamanDashboard />;
}

