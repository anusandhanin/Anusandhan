/**
 * Legacy: redirected to canonical /flashcards.
 */
import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/ai/flashcards-studio")({
  beforeLoad: () => {
    throw redirect({ to: "/flashcards" });
  },
});
