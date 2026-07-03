import { createFileRoute, Navigate, useParams } from "@tanstack/react-router";

// Legacy runner replaced by the unified Quiz Studio.
export const Route = createFileRoute("/_authenticated/quiz/$id")({
  head: () => ({ meta: [{ title: "Quiz — Anusandhan" }] }),
  component: LegacyQuizRedirect,
});

function LegacyQuizRedirect() {
  const { id } = useParams({ from: "/_authenticated/quiz/$id" });
  return <Navigate to="/ai/quiz-studio" search={{ quiz: id, attempt: 1 } as any} replace />;
}
