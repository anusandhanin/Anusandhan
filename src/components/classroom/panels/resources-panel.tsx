import { memo } from "react";
import { Link } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import { Library, FileText, Brain, PlayCircle, Bookmark, PenLine } from "lucide-react";

const ResourcesPanel = memo(function ResourcesPanel() {
  const items: Array<{ label: string; to: string; icon: LucideIcon; hint: string }> = [
    { label: "Library", to: "/library", icon: Library, hint: "Books & PDFs" },
    { label: "PYQs", to: "/pyqs", icon: FileText, hint: "Prev year Qs" },
    { label: "Mind Maps", to: "/ai/mindmap", icon: Brain, hint: "Visual maps" },
    { label: "Videos", to: "/library", icon: PlayCircle, hint: "Curated" },
    { label: "Bookmarks", to: "/library", icon: Bookmark, hint: "Saved" },
    { label: "Writer", to: "/notes/workspace", icon: PenLine, hint: "Notes" },
  ];
  return (
    <div className="grid grid-cols-3 gap-2">
      {items.map((it) => (
        <Link key={it.label} to={it.to}
          className="group rounded-lg border border-border/60 bg-card p-3 text-center hover:border-primary/50 transition">
          <div className="grid size-9 place-items-center rounded-lg bg-primary/10 text-primary mx-auto">
            <it.icon className="size-4" aria-hidden />
          </div>
          <div className="mt-2 text-[12px] font-semibold truncate">{it.label}</div>
          <div className="text-[10px] text-muted-foreground truncate">{it.hint}</div>
        </Link>
      ))}
    </div>
  );
});

export default ResourcesPanel;
