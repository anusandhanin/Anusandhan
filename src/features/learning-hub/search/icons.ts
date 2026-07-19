import {
  FileText,
  Layers,
  HelpCircle,
  Network,
  Image as ImageIcon,
  Target,
  BookMarked,
  Upload,
  MessageSquare,
  Brain,
  Sparkles,
} from "lucide-react";
import type { ComponentType } from "react";

export const TYPE_META: Record<
  string,
  { icon: ComponentType<{ className?: string }>; label: string; tone: string }
> = {
  note: { icon: FileText, label: "AI Notes", tone: "text-blue-600" },
  flashcards: { icon: Layers, label: "Flashcards", tone: "text-amber-600" },
  quiz: { icon: HelpCircle, label: "Quiz", tone: "text-emerald-600" },
  mindmap: { icon: Network, label: "Mind Map", tone: "text-purple-600" },
  infographic: { icon: ImageIcon, label: "Infographic", tone: "text-pink-600" },
  mock: { icon: Target, label: "Mock Test", tone: "text-red-600" },
  pyq: { icon: Target, label: "PYQ", tone: "text-orange-600" },
  bookmark: { icon: BookMarked, label: "Bookmark", tone: "text-amber-700" },
  upload: { icon: Upload, label: "Upload", tone: "text-slate-600" },
  raman_session: { icon: MessageSquare, label: "Raman Chat", tone: "text-indigo-600" },
  raman_explanation: { icon: MessageSquare, label: "Raman", tone: "text-indigo-600" },
  concept: { icon: Brain, label: "Concept", tone: "text-fuchsia-600" },
};

export function typeMeta(t?: string | null) {
  return (
    TYPE_META[t ?? ""] ?? {
      icon: Sparkles,
      label: t ?? "Item",
      tone: "text-muted-foreground",
    }
  );
}
