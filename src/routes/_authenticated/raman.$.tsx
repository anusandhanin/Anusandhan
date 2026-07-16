import { createFileRoute, redirect } from "@tanstack/react-router";

// Any unknown /raman/* URL safely lands on the Raman Dashboard.
export const Route = createFileRoute("/_authenticated/raman/$")({
  beforeLoad: () => {
    throw redirect({ to: "/raman" });
  },
  component: () => null,
});
