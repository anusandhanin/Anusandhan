import { Link } from "@tanstack/react-router";
import {
  FileText, Wand2, Layers, GraduationCap, CalendarRange, Network,
  Image as ImageIcon, Sparkles, BookOpenCheck, Bookmark, Trophy, Compass, X,
} from "lucide-react";
import { useEffect } from "react";

type Item = { to: string; label: string; desc: string; icon: any; tint: string };

const items: Item[] = [
  { to: "/ai/notes", label: "AI Notes", desc: "Generate study notes", icon: FileText, tint: "from-blue-500 to-cyan-500" },
  { to: "/ai/quiz-studio", label: "AI Quiz Studio", desc: "Adaptive quizzes", icon: Wand2, tint: "from-violet-500 to-fuchsia-500" },
  { to: "/ai/flashcards-studio", label: "Flashcards", desc: "Smart SRS cards", icon: Layers, tint: "from-pink-500 to-rose-500" },
  { to: "/ai/mock-tests", label: "Mock Tests", desc: "Full exam practice", icon: GraduationCap, tint: "from-amber-500 to-orange-500" },
  { to: "/ai/study-planner", label: "Study Planner", desc: "AI weekly plan", icon: CalendarRange, tint: "from-emerald-500 to-teal-500" },
  { to: "/ai/mind-maps", label: "Mind Maps", desc: "Visual structure", icon: Network, tint: "from-indigo-500 to-blue-500" },
  { to: "/ai/infographics", label: "Infographics", desc: "Printable visuals", icon: ImageIcon, tint: "from-fuchsia-500 to-purple-500" },
  { to: "/ai/doubt-solver", label: "Doubt Solver", desc: "Quick answers", icon: Sparkles, tint: "from-sky-500 to-indigo-500" },
  { to: "/mentor", label: "Raman Mentor", desc: "Learning intelligence", icon: Compass, tint: "from-violet-600 to-blue-600" },
  { to: "/quizzes", label: "Quiz Library", desc: "Browse quizzes", icon: BookOpenCheck, tint: "from-blue-500 to-indigo-500" },
  { to: "/bookmarks", label: "Bookmarks", desc: "Saved items", icon: Bookmark, tint: "from-teal-500 to-emerald-500" },
  { to: "/certificates", label: "Certificates", desc: "Your achievements", icon: Trophy, tint: "from-amber-500 to-yellow-500" },
];

export function StudySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  if (!open) return null;
  return (
    <div className="md:hidden fixed inset-0 z-[60]" role="dialog" aria-modal="true">
      <button
        type="button"
        onClick={onClose}
        className="absolute inset-0 bg-black/40 backdrop-blur-sm animate-in fade-in"
        aria-label="Close"
      />
      <div className="absolute bottom-0 inset-x-0 max-h-[85vh] bg-background/95 backdrop-blur-2xl border-t border-border rounded-t-[32px] shadow-2xl animate-in slide-in-from-bottom duration-300 flex flex-col pb-[env(safe-area-inset-bottom)]">
        <div className="pt-2.5 pb-1 grid place-items-center">
          <div className="h-1.5 w-12 rounded-full bg-muted-foreground/30" />
        </div>
        <div className="px-5 pt-2 pb-3 flex items-center justify-between">
          <div>
            <h2 className="font-heading text-xl font-bold">Study Tools</h2>
            <p className="text-xs text-muted-foreground">Everything to learn smarter</p>
          </div>
          <button
            onClick={onClose}
            className="size-9 rounded-full bg-muted grid place-items-center"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-4 pb-6">
          <div className="grid grid-cols-2 gap-3">
            {items.map((it) => {
              const Icon = it.icon;
              return (
                <Link
                  key={it.to}
                  to={it.to}
                  onClick={onClose}
                  className="group relative overflow-hidden rounded-3xl border border-border bg-card p-4 active:scale-[0.97] transition-transform shadow-sm"
                >
                  <div className={`size-11 rounded-2xl bg-gradient-to-br ${it.tint} text-white grid place-items-center shadow-md mb-3`}>
                    <Icon className="size-5" />
                  </div>
                  <div className="font-bold text-[15px] leading-tight">{it.label}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">{it.desc}</div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
