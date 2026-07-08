import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/classroom")({
  head: () => ({
    meta: [
      { title: "Classroom — Anusandhan" },
      { name: "description", content: "Your AI-powered chapter workspace: Learn, Understand, Practice, Master, Revise, and manage Resources — all connected." },
      { property: "og:title", content: "Classroom — Anusandhan" },
      { property: "og:description", content: "One chapter, one workspace, one learning journey." },
    ],
  }),
  component: () => <Outlet />,
});
