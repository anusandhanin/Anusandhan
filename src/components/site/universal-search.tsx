import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Search, X, FileText, Layers, BookOpenCheck, Network, Image as ImageIcon, Trophy, Bookmark as BookmarkIcon, Sparkles, CalendarRange, Clock } from "lucide-react";

type Entry = {
  id: string; label: string; sub?: string; to: string; icon: any;
  type: "chat" | "note" | "flashcard" | "quiz" | "mindmap" | "infographic" | "certificate" | "bookmark" | "plan" | "page";
};

const PAGES: Entry[] = [
  { id: "p1", label: "Dashboard", to: "/dashboard", icon: Sparkles, type: "page" },
  { id: "p2", label: "Raman AI Tutor", to: "/ai/nova", icon: Sparkles, type: "chat" },
  { id: "p3", label: "AI Notes Generator", to: "/ai/notes", icon: FileText, type: "note" },
  { id: "p4", label: "AI Quiz Studio", to: "/ai/quiz-studio", icon: BookOpenCheck, type: "quiz" },
  { id: "p5", label: "AI Flashcards Studio", to: "/ai/flashcards-studio", icon: Layers, type: "flashcard" },
  { id: "p6", label: "AI Mind Maps Studio", to: "/ai/mind-maps", icon: Network, type: "mindmap" },
  { id: "p7", label: "AI Infographics Studio", to: "/ai/infographics", icon: ImageIcon, type: "infographic" },
  { id: "p8", label: "AI Doubt Solver", to: "/ai/doubt-solver", icon: Sparkles, type: "chat" },
  { id: "p9", label: "AI Study Planner", to: "/ai/study-planner", icon: CalendarRange, type: "plan" },
  { id: "pA", label: "Certificates", to: "/certificates", icon: Trophy, type: "certificate" },
  { id: "pB", label: "Bookmarks", to: "/bookmarks", icon: BookmarkIcon, type: "bookmark" },
  { id: "pC", label: "Quizzes", to: "/quizzes", icon: BookOpenCheck, type: "quiz" },
  { id: "pD", label: "Notes", to: "/notes", icon: FileText, type: "note" },
  { id: "pE", label: "Flashcards", to: "/flashcards", icon: Layers, type: "flashcard" },
  { id: "pF", label: "Leaderboard", to: "/leaderboard", icon: Trophy, type: "page" },
  { id: "pG", label: "XP & Rewards", to: "/gamification", icon: Sparkles, type: "page" },
];

const TYPE_FILTERS: { id: Entry["type"] | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "chat", label: "Chats" },
  { id: "note", label: "Notes" },
  { id: "quiz", label: "Quizzes" },
  { id: "flashcard", label: "Flashcards" },
  { id: "mindmap", label: "Mind Maps" },
  { id: "infographic", label: "Infographics" },
  { id: "certificate", label: "Certificates" },
  { id: "bookmark", label: "Bookmarks" },
  { id: "plan", label: "Plans" },
];

const REC_LS = "anusandhan.search_recent.v1";

export function UniversalSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [type, setType] = useState<Entry["type"] | "all">("all");
  const [recent, setRecent] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (typeof window === "undefined") return;
    try { setRecent(JSON.parse(localStorage.getItem(REC_LS) || "[]")); } catch {}
  }, [open]);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
  }, [open]);

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    let pool = PAGES;
    if (type !== "all") pool = pool.filter((p) => p.type === type);
    if (!term) return pool.slice(0, 10);
    return pool.filter((p) => p.label.toLowerCase().includes(term) || p.sub?.toLowerCase().includes(term)).slice(0, 12);
  }, [q, type]);

  const go = (to: string, label: string) => {
    const next = [label, ...recent.filter((r) => r !== label)].slice(0, 6);
    setRecent(next);
    if (typeof window !== "undefined") localStorage.setItem(REC_LS, JSON.stringify(next));
    onClose();
    setQ("");
    navigate({ to });
  };

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-sm flex items-start justify-center pt-[10vh] px-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-2xl bg-card border border-border rounded-3xl shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-5 py-4 border-b border-border">
          <Search className="size-5 text-muted-foreground" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search anything — chats, notes, quizzes, certificates…"
            className="flex-1 bg-transparent outline-none text-sm"
          />
          <kbd className="hidden sm:inline text-[10px] px-1.5 py-0.5 bg-muted rounded font-mono">ESC</kbd>
          <button onClick={onClose} className="size-7 grid place-items-center rounded-full hover:bg-muted"><X className="size-4" /></button>
        </div>

        <div className="flex gap-1.5 overflow-x-auto px-4 py-2 border-b border-border">
          {TYPE_FILTERS.map((f) => (
            <button key={f.id} onClick={() => setType(f.id)}
              className={`shrink-0 px-2.5 py-1 text-[11px] font-semibold rounded-full transition ${type === f.id ? "bg-brand text-brand-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>
              {f.label}
            </button>
          ))}
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2">
          {!q && recent.length > 0 && (
            <div className="px-3 py-2">
              <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-2">
                <Clock className="size-3" /> Recent
              </div>
              <div className="flex flex-wrap gap-1.5">
                {recent.map((r) => (
                  <button key={r} onClick={() => setQ(r)} className="px-2.5 py-1 text-xs bg-muted rounded-full hover:bg-muted/70">{r}</button>
                ))}
              </div>
            </div>
          )}

          {results.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">No results for "{q}"</div>
          ) : (
            <div className="space-y-1">
              {results.map((r) => {
                const Icon = r.icon;
                return (
                  <button key={r.id} onClick={() => go(r.to, r.label)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-muted transition text-left">
                    <div className="size-8 rounded-lg bg-brand-soft text-brand grid place-items-center">
                      <Icon className="size-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold truncate">
                        {highlight(r.label, q)}
                      </div>
                      {r.sub && <div className="text-xs text-muted-foreground truncate">{r.sub}</div>}
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-semibold uppercase">{r.type}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="border-t border-border px-4 py-2 text-[10px] text-muted-foreground flex items-center justify-between">
          <span>Press <kbd className="px-1 py-0.5 bg-muted rounded font-mono">↵</kbd> to open</span>
          <span><kbd className="px-1 py-0.5 bg-muted rounded font-mono">⌘K</kbd> anywhere</span>
        </div>
      </div>
    </div>
  );
}

function highlight(text: string, term: string) {
  const t = term.trim();
  if (!t) return text;
  const i = text.toLowerCase().indexOf(t.toLowerCase());
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark className="bg-brand-soft text-brand rounded px-0.5">{text.slice(i, i + t.length)}</mark>
      {text.slice(i + t.length)}
    </>
  );
}

export function useUniversalSearch() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);
  return { open, setOpen };
}
