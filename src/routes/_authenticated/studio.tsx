// Slice 7 — Study Workspace Studio route.
// Desktop renders the full unified IDE-style workspace. On mobile
// (<lg), the existing standalone tool routes remain the canonical
// surface; this route surfaces links to them so the mobile UI is
// untouched.

import { createFileRoute, Link } from "@tanstack/react-router";
import { FileText, Layers, HelpCircle, Network, BookOpen, ArrowRight } from "lucide-react";
import { StudioWorkspace } from "@/components/studio/studio-workspace";

export const Route = createFileRoute("/_authenticated/studio")({
  head: () => ({
    meta: [
      { title: "Study Studio — Anusandhan" },
      { name: "description", content: "Notes, flashcards, quiz, mind maps and PDF reader in one unified workspace." },
    ],
  }),
  component: StudioPage,
});

const MOBILE_TOOLS = [
  { to: "/notes/workspace", icon: FileText, label: "Notes" },
  { to: "/ai/smart-flashcards", icon: Layers, label: "Flashcards" },
  { to: "/ai/quiz-generator", icon: HelpCircle, label: "Quiz" },
  { to: "/mind-maps", icon: Network, label: "Mind Maps" },
  { to: "/ai/pdf", icon: BookOpen, label: "PDF Reader" },
];

function StudioPage() {
  return (
    <>
      <div className="hidden lg:block">
        <StudioWorkspace />
      </div>
      <div className="lg:hidden space-y-3 p-4">
        <h1 className="font-heading text-xl font-bold">Study Studio</h1>
        <p className="text-sm text-muted-foreground">
          The unified desktop studio opens on larger screens. Pick a tool to continue on mobile.
        </p>
        <ul className="space-y-2">
          {MOBILE_TOOLS.map((t) => (
            <li key={t.to}>
              <Link
                to={t.to}
                className="group flex items-center gap-3 rounded-2xl border border-border/60 bg-card p-4 hover:border-violet-400/60 transition"
              >
                <t.icon className="size-5 text-violet-600" />
                <span className="flex-1 font-semibold">{t.label}</span>
                <ArrowRight className="size-4 text-muted-foreground group-hover:translate-x-0.5 transition" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
