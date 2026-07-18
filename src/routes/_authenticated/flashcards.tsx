/**
 * Canonical Flashcards route.
 *
 * All previous surfaces (/ai/smart-flashcards, /ai/flashcards-studio,
 * per-deck management pages) redirect here. Composition lives in
 * `src/components/flashcards/canonical/home.tsx`.
 */

import { createFileRoute } from "@tanstack/react-router";
import { FlashcardsHome } from "@/components/flashcards/canonical/home";

export const Route = createFileRoute("/_authenticated/flashcards")({
  head: () => ({
    meta: [
      { title: "Flashcards — Anusandhan" },
      {
        name: "description",
        content:
          "Spaced-repetition flashcards for competitive exams. Draft with Raman, review daily, remember longer.",
      },
    ],
  }),
  component: FlashcardsHome,
});
