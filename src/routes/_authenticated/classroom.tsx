import { createFileRoute, Outlet, useMatches } from "@tanstack/react-router";
import { StudyContextHeader } from "@/components/classroom/study-context-header";

export const Route = createFileRoute("/_authenticated/classroom")({
  head: () => ({
    meta: [
      { title: "Classroom — Anusandhan" },
      { name: "description", content: "Your AI-powered chapter workspace: Learn, Understand, Practice, Master, Revise, and manage Resources — all connected." },
      { property: "og:title", content: "Classroom — Anusandhan" },
      { property: "og:description", content: "One chapter, one workspace, one learning journey." },
    ],
  }),
  component: ClassroomLayout,
});

function ClassroomLayout() {
  // Hide the noisy study-context strip on the dashboard index.
  // It remains available inside chapter / feature workspaces where the
  // subject/chapter context is actually useful.
  const matches = useMatches();
  const isIndex = matches[matches.length - 1]?.routeId === "/_authenticated/classroom/";
  return (
    <>
      {!isIndex && <StudyContextHeader />}
      <Outlet />
    </>
  );
}
