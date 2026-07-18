// Backwards-compat redirect: the former /ai/doubt-solver is now /ask-raman.
import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/ai/doubt-solver")({
  beforeLoad: () => {
    throw redirect({ to: "/ask-raman" });
  },
});
