import { Layers } from "lucide-react";
import { ArtifactTab } from "./ArtifactTab";
import type { StudyNoteRow } from "../types";

export default function FlashcardsTab({ note }: { note: StudyNoteRow }) {
  return (
    <ArtifactTab
      note={note}
      icon={Layers}
      title="Flashcards from this note"
      description="Raman turns the key ideas of this note into spaced-repetition cards you can review anywhere."
      primary={{ label: "Generate flashcards", to: "/flashcards" }}
      secondary={{ label: "Open flashcards studio", to: "/flashcards" }}
      tips={[
        "Cards use the SM-2 scheduler — you'll see harder ones more often.",
        "Every card links back to the exact paragraph in this note.",
        "Rate each card as Hard / Good / Easy to tune your revision plan.",
      ]}
      accent={{ bg: "bg-amber-100", ink: "text-amber-700", cover: "from-amber-100 via-white to-orange-50" }}
    />
  );
}
