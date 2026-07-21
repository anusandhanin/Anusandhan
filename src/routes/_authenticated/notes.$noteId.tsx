import { createFileRoute } from "@tanstack/react-router";

import { StudyWorkspace } from "@/features/notes/study/StudyWorkspace";

export const Route = createFileRoute("/_authenticated/notes/$noteId")({
  head: ({ params }) => ({
    meta: [
      { title: `Study Workspace — Anusandhan` },
      { name: "description", content: `Study, revise and generate artifacts from note ${params.noteId}.` },
    ],
  }),
  component: RouteComponent,
});

function RouteComponent() {
  const { noteId } = Route.useParams();
  return <StudyWorkspace noteId={noteId} />;
}
