import { createFileRoute, Outlet } from "@tanstack/react-router";

// Layout wrapper for the Notes surface: `/notes` (dashboard) and `/notes/workspace`.
export const Route = createFileRoute("/_authenticated/notes")({
  component: () => <Outlet />,
});
