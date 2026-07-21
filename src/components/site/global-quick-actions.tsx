// Slice 6 — Global Quick Actions floating menu (desktop-only).
// A single always-available FAB that expands into the most common
// cross-workspace actions. Complements the ⌘K command palette by
// giving mouse users a discoverable entry point that never depends
// on remembering a shortcut.

import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Sparkles, Plus, X, MessageSquare, FileText, HelpCircle,
  UploadCloud, Target, PlayCircle,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Action = { icon: LucideIcon; label: string; to: string; tint: string };

const ACTIONS: Action[] = [
  { icon: MessageSquare, label: "Ask Raman", to: "/raman/tutor", tint: "from-indigo-500 to-violet-600" },
  { icon: FileText, label: "Generate Notes", to: "/notes/workspace", tint: "from-sky-500 to-blue-600" },
  { icon: HelpCircle, label: "Generate Quiz", to: "/ai/quiz-generator", tint: "from-amber-500 to-orange-600" },
  { icon: PlayCircle, label: "Continue Learning", to: "/classroom", tint: "from-emerald-500 to-teal-600" },
  { icon: Target, label: "Start Mock", to: "/quizzes", tint: "from-rose-500 to-pink-600" },
  { icon: UploadCloud, label: "Upload PDF", to: "/raman/uploads", tint: "from-fuchsia-500 to-purple-600" },
];

export function GlobalQuickActions() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  return (
    <div
      ref={ref}
      className="hidden lg:block fixed bottom-6 right-6 z-40"
      aria-label="Quick actions"
    >
      {open ? (
        <div
          role="menu"
          className="mb-3 flex flex-col-reverse items-end gap-2 animate-fade-in"
        >
          {ACTIONS.map((a, i) => {
            const Icon = a.icon;
            return (
              <Link
                key={a.label}
                to={a.to}
                role="menuitem"
                onClick={() => setOpen(false)}
                style={{ animationDelay: `${i * 30}ms` }}
                className="group flex items-center gap-2 rounded-full border border-border/60 bg-card/95 pl-2 pr-4 py-1.5 shadow-md backdrop-blur hover:border-violet-400/60 hover:shadow-lg hover:-translate-y-0.5 transition animate-fade-in"
              >
                <span className={cn("grid size-7 place-items-center rounded-full text-white bg-gradient-to-br shadow-sm", a.tint)}>
                  <Icon className="size-3.5" />
                </span>
                <span className="text-[12px] font-semibold text-foreground">{a.label}</span>
              </Link>
            );
          })}
        </div>
      ) : null}

      <button
        type="button"
        aria-expanded={open}
        aria-label={open ? "Close quick actions" : "Open quick actions"}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "grid size-13 h-13 w-13 place-items-center rounded-full text-white shadow-xl transition-all duration-200",
          "bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 hover:brightness-110 hover:-translate-y-0.5",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        )}
        style={{ height: 52, width: 52 }}
      >
        {open ? <X className="size-5" /> : <Sparkles className="size-5" />}
        <span className="sr-only">Quick actions</span>
        {!open ? (
          <span className="absolute -top-1 -right-1 grid size-4 place-items-center rounded-full bg-background text-[9px] font-bold text-brand shadow badge-pop">
            <Plus className="size-2.5" />
          </span>
        ) : null}
      </button>
    </div>
  );
}
