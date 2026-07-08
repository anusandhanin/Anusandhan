import { createFileRoute } from "@tanstack/react-router";
import { MentorPage } from "./mentor";
import { MentorCoachingHeader } from "@/components/raman/coaching-header";
import { RamanSuggestedActions } from "@/components/raman/suggested-actions";

export const Route = createFileRoute("/_authenticated/raman/mentor")({
  head: () => ({ meta: [{ title: "Raman Mentor — Anusandhan" }] }),
  component: RamanMentorPage,
});

function RamanMentorPage() {
  return (
    <div className="space-y-4">
      <MentorCoachingHeader />
      <RamanSuggestedActions />
      <MentorPage />
    </div>
  );
}
