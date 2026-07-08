import { createFileRoute } from "@tanstack/react-router";
import { StudyPlannerStudio } from "./ai.study-planner";

export const Route = createFileRoute("/_authenticated/raman/planner")({
  head: () => ({ meta: [{ title: "Raman Study Planner — Anusandhan" }] }),
  component: StudyPlannerStudio,
});
