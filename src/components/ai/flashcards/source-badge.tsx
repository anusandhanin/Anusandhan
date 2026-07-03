import { Link } from "@tanstack/react-router";
import { FileText, FileType2, FileQuestion, Sparkles, Pencil, Brain, ArrowUpRight } from "lucide-react";

export type FlashcardSource = {
  source_type?: string | null;
  source_id?: string | null;
  source_ref?: Record<string, any> | null;
};

type Meta = { label: string; icon: any; tone: string; href?: string | null };

/** Build display meta + a best-effort back-link for a card's source. */
function metaFor(src: FlashcardSource): Meta {
  const type = src.source_type || "manual";
  const id = src.source_id;
  const ref = (src.source_ref ?? {}) as Record<string, any>;
  switch (type) {
    case "notes":
    case "notebook":
      return {
        label: ref.title || "From your notes",
        icon: FileText,
        tone: "bg-brand-soft text-brand border-brand/20",
        href: id ? `/ai/notes?open=${encodeURIComponent(id)}` : "/ai/notes",
      };
    case "pdf":
      return {
        label: ref.title ? `PDF · ${ref.title}${ref.page ? ` · p.${ref.page}` : ""}` : "From a PDF",
        icon: FileType2,
        tone: "bg-purple-500/10 text-purple-500 border-purple-500/20",
        href: id ? `/ai/pdf?doc=${encodeURIComponent(id)}${ref.page ? `&page=${ref.page}` : ""}` : "/ai/pdf",
      };
    case "quiz":
    case "quiz_mistake":
      return {
        label: ref.title ? `Quiz mistake · ${ref.title}` : "From a quiz mistake",
        icon: FileQuestion,
        tone: "bg-warning/15 text-warning border-warning/25",
        href: id ? `/ai/quiz-studio?attempt=${encodeURIComponent(id)}` : "/ai/quiz-studio",
      };
    case "raman":
    case "tutor":
      return {
        label: "From a Raman chat",
        icon: Sparkles,
        tone: "bg-brand-soft text-brand border-brand/20",
        href: id ? `/ai/nova?session=${encodeURIComponent(id)}` : "/ai/nova",
      };
    case "engine":
    case "recommendation":
      return { label: "Recommended by Learning Engine", icon: Brain, tone: "bg-success/15 text-success border-success/25", href: null };
    case "manual":
    default:
      return { label: "Manually created", icon: Pencil, tone: "bg-muted text-muted-foreground border-border", href: null };
  }
}

export function SourceBadge({ card, compact = false }: { card: FlashcardSource; compact?: boolean }) {
  const m = metaFor(card);
  const Icon = m.icon;
  const chipClass = `inline-flex items-center gap-1.5 px-2.5 h-7 rounded-full border text-[11px] font-semibold ${m.tone}`;
  const label = compact ? (m.label.length > 28 ? m.label.slice(0, 27) + "…" : m.label) : m.label;
  if (m.href) {
    return (
      <Link to={m.href} className={`${chipClass} hover:opacity-90 transition`} aria-label={`Open source: ${m.label}`}>
        <Icon className="size-3.5" />
        <span className="truncate max-w-[220px]">{label}</span>
        <ArrowUpRight className="size-3" />
      </Link>
    );
  }
  return (
    <span className={chipClass} aria-label={`Source: ${m.label}`}>
      <Icon className="size-3.5" />
      <span className="truncate max-w-[220px]">{label}</span>
    </span>
  );
}
