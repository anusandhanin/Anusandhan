import { createFileRoute, redirect } from "@tanstack/react-router";

// Legacy path — Infographics moved out of the AI namespace and now lives at /infographics.
export const Route = createFileRoute("/_authenticated/ai/infographics")({
  beforeLoad: () => {
    throw redirect({ to: "/infographics" });
  },
});
