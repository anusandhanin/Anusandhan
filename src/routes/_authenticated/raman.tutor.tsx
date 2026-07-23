import { createFileRoute } from "@tanstack/react-router";
import { NovaTutor } from "@/features/nova/tutor-page";
import { RamanContextPanel } from "@/components/raman/context-panel";
import { RamanSuggestedActions } from "@/components/raman/suggested-actions";

export const Route = createFileRoute("/_authenticated/raman/tutor")({
  head: () => ({ meta: [{ title: "Raman Tutor — Anusandhan" }] }),
  component: RamanTutorPage,
});

function RamanTutorPage() {
  return (
    <div className="space-y-3">
      <RamanContextPanel />
      <RamanSuggestedActions />
      <NovaTutor />
    </div>
  );
}
