import { createFileRoute } from "@tanstack/react-router";
import { StudyPlannerStudio } from "@/features/study-planner/planner-page";

export const Route = createFileRoute("/_authenticated/ai/study-planner")({
  head: () => ({ meta: [{ title: "Study Planner — Anusandhan" }] }),
  component: StudyPlannerStudio,
});
