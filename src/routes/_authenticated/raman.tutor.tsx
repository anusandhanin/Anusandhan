import { createFileRoute } from "@tanstack/react-router";
import { NovaTutor } from "./ai.nova";

export const Route = createFileRoute("/_authenticated/raman/tutor")({
  head: () => ({ meta: [{ title: "Raman Tutor — Anusandhan" }] }),
  component: NovaTutor,
});
