import { Link } from "@tanstack/react-router";
import { BookOpen, MessageSquare, StickyNote, Target, ArrowRight } from "lucide-react";
import type { GraphNode } from "./types";

/**
 * Click-through menu for a selected node. Deep-links into existing
 * workspaces — never invents routes.
 */
export function NodeActions({ node, onClose }: { node: GraphNode; onClose?: () => void }) {
  const q = encodeURIComponent(node.label);
  const actions = [
    { to: "/classroom" as const, label: "Open chapter", icon: BookOpen },
    { to: "/notes" as const, label: "Open notes", icon: StickyNote },
    { to: "/flashcards" as const, label: "Open flashcards", icon: StickyNote },
    { to: "/quizzes" as const, label: "Generate quiz", icon: Target },
    { to: `/ask-raman?q=${q}` as const, label: "Ask Raman", icon: MessageSquare },
  ];
  return (
    <div className="rounded-xl border border-border/60 bg-card/95 backdrop-blur p-2 shadow-md w-56">
      <div className="px-2 pt-1 pb-2 text-xs text-muted-foreground truncate">{node.label}</div>
      <div className="space-y-0.5">
        {actions.map((a) => (
          <Link
            key={a.label}
            to={a.to}
            onClick={onClose}
            className="flex items-center gap-2 px-2 py-1.5 rounded-md text-sm hover:bg-muted transition-colors"
          >
            <a.icon className="h-4 w-4 text-muted-foreground" />
            <span>{a.label}</span>
            <ArrowRight className="ml-auto h-3.5 w-3.5 opacity-40" />
          </Link>
        ))}
      </div>
    </div>
  );
}
