import { createFileRoute } from "@tanstack/react-router";
import { NotesDashboard } from "@/features/notes";

export const Route = createFileRoute("/_authenticated/notes/")({
  head: () => ({
    meta: [
      { title: "Study Notes — Anusandhan" },
      { name: "description", content: "Everything you've learned, organized beautifully for revision." },
    ],
  }),
  component: NotesDashboard,
});
