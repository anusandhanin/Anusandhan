import { createFileRoute, redirect } from "@tanstack/react-router";

// Legacy path — Notes moved out of the AI namespace and now lives at /notes.
export const Route = createFileRoute("/_authenticated/ai/notes")({
  beforeLoad: () => {
    throw redirect({ to: "/notes", replace: true });
  },
});
