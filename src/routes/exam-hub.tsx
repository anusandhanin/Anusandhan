import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/exam-hub")({
  component: () => <Outlet />,
});
