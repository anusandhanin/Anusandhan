import { createFileRoute } from "@tanstack/react-router";
import { StudyPlannerStudio } from "@/features/study-planner/planner-page";

export const Route = createFileRoute("/_authenticated/raman/planner")({
  head: () => ({ meta: [{ title: "Raman Study Planner — Anusandhan" }] }),
  component: StudyPlannerStudio,
});
