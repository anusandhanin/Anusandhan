import { Network } from "lucide-react";
import { ArtifactTab } from "./ArtifactTab";
import type { StudyNoteRow } from "../types";

export default function MindMapTab({ note }: { note: StudyNoteRow }) {
  return (
    <ArtifactTab
      note={note}
      icon={Network}
      title="Mind map of this note"
      description="See how every idea in this note connects — perfect for last-minute revision or building intuition."
      primary={{ label: "Generate mind map", to: "/mind-maps" }}
      tips={[
        "Branches are collapsible so you can study one subtree at a time.",
        "Nodes link back to the source paragraph — click any concept to open it.",
        "The graph mode reveals how this note connects to your other notes.",
      ]}
      accent={{ bg: "bg-indigo-100", ink: "text-indigo-700", cover: "from-indigo-100 via-white to-sky-50" }}
    />
  );
}
