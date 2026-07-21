import { Target } from "lucide-react";
import { ArtifactTab } from "./ArtifactTab";
import type { StudyNoteRow } from "../types";

export default function PracticeTab({ note }: { note: StudyNoteRow }) {
  return (
    <ArtifactTab
      note={note}
      icon={Target}
      title="Practice with previous-year questions"
      description="Practice PYQs Raman thinks are the most likely to appear from this topic in your target exam."
      primary={{ label: "Start practice session", to: "/pyqs" }}
      tips={[
        "Questions are ranked by exam frequency and your current mastery.",
        "Every mistake surfaces the exact section of this note that explains it.",
        "You'll get a mini exam-readiness score after each session.",
      ]}
      accent={{ bg: "bg-emerald-100", ink: "text-emerald-700", cover: "from-emerald-100 via-white to-lime-50" }}
    />
  );
}
