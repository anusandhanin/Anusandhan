import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * Legacy AI Notes route — Notes Studio V3 removes AI branding and
 * consolidates every notes surface under `/notes`. This file exists only
 * to preserve inbound links from the old `/ai/notes` URL.
 */
export const Route = createFileRoute("/_authenticated/ai/notes")({
  beforeLoad: () => {
    throw redirect({ to: "/notes" });
  },
});
