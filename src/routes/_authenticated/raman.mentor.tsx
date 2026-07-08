import { createFileRoute } from "@tanstack/react-router";
import { MentorPage } from "./mentor";

export const Route = createFileRoute("/_authenticated/raman/mentor")({
  head: () => ({ meta: [{ title: "Raman Mentor — Anusandhan" }] }),
  component: MentorPage,
});
