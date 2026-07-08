import { createFileRoute, Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/raman/planner")({
  component: () => <Navigate to="/ai/study-planner" replace />,
});
