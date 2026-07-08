import { createFileRoute, Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/raman/tutor")({
  component: () => <Navigate to="/ai/nova" replace />,
});
