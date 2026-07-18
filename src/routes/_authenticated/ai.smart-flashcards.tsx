/**
 * Legacy: redirected to canonical /flashcards.
 */
import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/ai/smart-flashcards")({
  beforeLoad: () => {
    throw redirect({ to: "/flashcards" });
  },
});
