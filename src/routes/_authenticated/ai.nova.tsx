import { createFileRoute } from "@tanstack/react-router";
import { NovaTutor } from "@/features/nova/tutor-page";

export const Route = createFileRoute("/_authenticated/ai/nova")({
  head: () => ({
    meta: [
      { title: "Raman AI Tutor — Anusandhan" },
      { name: "description", content: "Chat with Raman, your AI learning companion for any subject." },
    ],
  }),
  component: NovaTutor,
});
