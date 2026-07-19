import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/ai/mind-maps")({
  beforeLoad: () => {
    throw redirect({ to: "/mind-maps" });
  },
});
