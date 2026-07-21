import { HelpCircle } from "lucide-react";
import { ArtifactTab } from "./ArtifactTab";
import type { StudyNoteRow } from "../types";

export default function QuizTab({ note }: { note: StudyNoteRow }) {
  return (
    <ArtifactTab
      note={note}
      icon={HelpCircle}
      title="Quiz on this note"
      description="Test your recall with an adaptive quiz built from the ideas Raman detected in this note."
      primary={{ label: "Generate quiz", to: "/quizzes" }}
      tips={[
        "Difficulty adjusts as you answer, so the quiz stays useful.",
        "Wrong answers become future flashcards automatically.",
        "Your quiz history feeds the mastery score in the Revision panel.",
      ]}
      accent={{ bg: "bg-rose-100", ink: "text-rose-700", cover: "from-rose-100 via-white to-pink-50" }}
    />
  );
}
