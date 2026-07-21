import { ImageIcon } from "lucide-react";
import { ArtifactTab } from "./ArtifactTab";
import type { StudyNoteRow } from "../types";

export default function InfographicTab({ note }: { note: StudyNoteRow }) {
  return (
    <ArtifactTab
      note={note}
      icon={ImageIcon}
      title="Infographic of this note"
      description="A shareable one-glance visual summary — great for revision walls or explaining a concept to a friend."
      primary={{ label: "Generate infographic", to: "/infographics" }}
      tips={[
        "Choose from vertical (story), landscape (poster) and square (social) formats.",
        "Colour palettes stay consistent with your subject accent.",
        "Export as PNG, PDF, or a shareable link in one click.",
      ]}
      accent={{ bg: "bg-teal-100", ink: "text-teal-700", cover: "from-teal-100 via-white to-emerald-50" }}
    />
  );
}
