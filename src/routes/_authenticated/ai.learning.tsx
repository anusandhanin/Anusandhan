import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/ai/learning")({
  beforeLoad: () => {
    throw redirect({ to: "/learning" });
  },
  component: () => null,
});
