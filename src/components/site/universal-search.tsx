import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Search, X, FileText, Layers, BookOpenCheck, Network, Image as ImageIcon,
  Trophy, Bookmark as BookmarkIcon, Sparkles, CalendarRange, Clock, ArrowRight,
  Bot, BookOpen, Wand2, Rocket, Upload, PlayCircle, Zap, GraduationCap,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { matchMockSearchIntents } from "@/lib/mock-tests/search-intents";
import { publishLaunchPayload } from "@/lib/mock-tests/launch-bus";

type EntryType =
  | "chat" | "note" | "flashcard" | "quiz" | "pdf" | "mindmap" | "infographic"
  | "certificate" | "bookmark" | "plan" | "page" | "action";

type Entry = {
  id: string;
  label: string;
  sub?: string;
  to: string;
  icon: any;
  type: EntryType;
  action?: () => void;
};

const PAGES: Entry[] = [
  { id: "p1", label: "Dashboard", to: "/dashboard", icon: Sparkles, type: "page" },
  { id: "p2", label: "Raman AI Tutor", to: "/ai/nova", icon: Bot, type: "chat" },
  { id: "p3", label: "Notes Generator", to: "/notes/workspace", icon: FileText, type: "note" },
  { id: "p4", label: "Quiz Studio", to: "/ai/quiz-studio", icon: Wand2, type: "quiz" },
  { id: "p5", label: "Flashcards Studio", to: "/ai/flashcards-studio", icon: Layers, type: "flashcard" },
  { id: "p6", label: "Mind Maps Studio", to: "/mind-maps", icon: Network, type: "mindmap" },
  { id: "p7", label: "Infographics Studio", to: "/infographics", icon: ImageIcon, type: "infographic" },
  { id: "p8", label: "Ask Raman", to: "/ask-raman", icon: Sparkles, type: "chat" },
  { id: "p9", label: "Planner", to: "/planner", icon: CalendarRange, type: "plan" },
  { id: "pA", label: "Certificates", to: "/certificates", icon: Trophy, type: "certificate" },
  { id: "pB", label: "Bookmarks", to: "/bookmarks", icon: BookmarkIcon, type: "bookmark" },
  { id: "pC", label: "Quizzes", to: "/quizzes", icon: BookOpenCheck, type: "quiz" },
  { id: "pD", label: "Notes", to: "/notes", icon: FileText, type: "note" },
  { id: "pE", label: "Flashcards", to: "/flashcards", icon: Layers, type: "flashcard" },
  { id: "pF", label: "Leaderboard", to: "/leaderboard", icon: Trophy, type: "page" },
  { id: "pG", label: "PDF Teacher", to: "/ai/pdf", icon: BookOpen, type: "pdf" },
  { id: "pH", label: "Classroom", to: "/classroom", icon: BookOpen, type: "page" },
  { id: "pI", label: "Profile", to: "/profile", icon: Sparkles, type: "page" },
  { id: "pJ", label: "Achievements", to: "/achievements", icon: Trophy, type: "page" },
  { id: "pK", label: "Community", to: "/community", icon: Trophy, type: "page" },
  { id: "pL", label: "Ambassador Program", to: "/community/ambassadors", icon: Trophy, type: "page" },
  { id: "pM", label: "Community Leaderboards", to: "/community/leaderboards", icon: Trophy, type: "page" },
  { id: "pN", label: "Invite Friends", to: "/referrals", icon: Sparkles, type: "page" },
  { id: "pO", label: "Analytics", to: "/analytics", icon: Sparkles, type: "page" },
  { id: "pP", label: "Daily Challenges", to: "/challenges", icon: Zap, type: "page" },
  { id: "pQ", label: "Badges & XP", to: "/badges", icon: Trophy, type: "page" },
];

const QUICK_ACTIONS: Entry[] = [
  { id: "a1", label: "Ask Raman", sub: "Start a new tutor chat", to: "/ai/nova?new=1", icon: Bot, type: "action" },
  { id: "a2", label: "Generate Quiz", sub: "Practice questions", to: "/ai/quiz-studio?new=1", icon: Wand2, type: "action" },
  { id: "a3", label: "Upload PDF", sub: "Add a document to teach", to: "/ai/pdf?upload=1", icon: Upload, type: "action" },
  { id: "a4", label: "Open Today's Plan", sub: "Jump to your planner", to: "/planner", icon: CalendarRange, type: "action" },
  { id: "a5", label: "Review Flashcards", sub: "Today's due cards", to: "/ai/flashcards-studio?daily=1", icon: Zap, type: "action" },
  { id: "a6", label: "Continue Reading", sub: "Resume the last PDF", to: "/ai/pdf?resume=1", icon: PlayCircle, type: "action" },
  { id: "a7", label: "Generate Notes", sub: "AI-generated notes", to: "/notes/workspace?new=1", icon: FileText, type: "action" },
  { id: "a8", label: "Generate Flashcards", sub: "Create a new deck", to: "/ai/flashcards-studio?new=1", icon: Rocket, type: "action" },
  { id: "a9", label: "Create Mock Test", sub: "Full-length practice", to: "/ai/mock-tests?new=1", icon: Wand2, type: "action" },
  { id: "aA", label: "Invite Friends", sub: "Share your referral link", to: "/referrals", icon: Sparkles, type: "action" },
  { id: "aB", label: "Upgrade Premium", sub: "Unlock everything", to: "/profile", icon: Sparkles, type: "action" },
  { id: "aC", label: "Open Community", sub: "Join your peers", to: "/community", icon: Trophy, type: "action" },
  { id: "aD", label: "Edit Profile", sub: "Your student identity", to: "/profile", icon: Sparkles, type: "action" },
  { id: "aE", label: "Settings", sub: "Preferences and account", to: "/profile", icon: Sparkles, type: "action" },
  { id: "aF", label: "Help & Support", sub: "Get in touch", to: "/profile", icon: Sparkles, type: "action" },
];


const TYPE_FILTERS: { id: EntryType | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "action", label: "Actions" },
  { id: "chat", label: "Chats" },
  { id: "note", label: "Notes" },
  { id: "quiz", label: "Quizzes" },
  { id: "flashcard", label: "Flashcards" },
  { id: "pdf", label: "PDFs" },
  { id: "bookmark", label: "Bookmarks" },
  { id: "plan", label: "Plans" },
];

const REC_LS = "anusandhan.search_recent.v1";

function useSearchIndex(term: string) {
  const { user } = useAuth();
  const uid = user?.id;
  const q = term.trim();
  return useQuery({
    queryKey: ["universal-search", uid, q],
    enabled: !!uid && q.length >= 2,
    staleTime: 15_000,
    queryFn: async (): Promise<Entry[]> => {
      if (!uid) return [];
      const like = `%${q}%`;
      const results = await Promise.all([
        safe(async () => {
          const { data } = await supabase
            .from("ai_notes").select("id,title,subject").eq("user_id", uid).ilike("title", like).limit(6);
          return (data || []).map((n: any) => ({
            id: `n-${n.id}`, label: n.title, sub: n.subject || "Note",
            to: `/notes/workspace?id=${n.id}`, icon: FileText, type: "note" as EntryType,
          }));
        }),
        safe(async () => {
          const { data } = await supabase
            .from("ai_flashcard_decks").select("id,title,subject").eq("user_id", uid).ilike("title", like).limit(6);
          return (data || []).map((d: any) => ({
            id: `d-${d.id}`, label: d.title, sub: d.subject || "Deck",
            to: `/ai/flashcards-studio?deck=${d.id}`, icon: Layers, type: "flashcard" as EntryType,
          }));
        }),
        safe(async () => {
          const { data } = await supabase
            .from("ai_generated_quizzes").select("id,title").eq("user_id", uid).ilike("title", like).limit(6);
          return (data || []).map((z: any) => ({
            id: `q-${z.id}`, label: z.title, sub: "Quiz",
            to: `/ai/quiz-studio?id=${z.id}`, icon: Wand2, type: "quiz" as EntryType,
          }));
        }),
        safe(async () => {
          const { data } = await supabase
            .from("pdf_documents").select("id,title,file_name").eq("user_id", uid)
            .or(`title.ilike.${like},file_name.ilike.${like}`).limit(6);
          return (data || []).map((p: any) => ({
            id: `pdf-${p.id}`, label: p.title || p.file_name, sub: "PDF",
            to: `/ai/pdf?id=${p.id}`, icon: BookOpen, type: "pdf" as EntryType,
          }));
        }),
        safe(async () => {
          const { data } = await supabase
            .from("ai_tutor_sessions").select("id,title").eq("user_id", uid).ilike("title", like).limit(6);
          return (data || []).map((s: any) => ({
            id: `t-${s.id}`, label: s.title, sub: "Chat",
            to: `/ai/nova?session=${s.id}`, icon: Bot, type: "chat" as EntryType,
          }));
        }),
      ]);
      const flat: (Entry | null)[] = results.flat() as (Entry | null)[];
      return flat.filter((x): x is Entry => x !== null);
    },
  });
}

async function safe<T>(fn: () => Promise<T>): Promise<T | null> {
  try { return await fn(); } catch { return null; }
}

export function UniversalSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [type, setType] = useState<EntryType | "all">("all");
  const [recent, setRecent] = useState<string[]>([]);
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (typeof window === "undefined") return;
    try { setRecent(JSON.parse(localStorage.getItem(REC_LS) || "[]")); } catch {}
  }, [open]);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
    if (!open) { setQ(""); setCursor(0); }
  }, [open]);

  const { data: remote = [], isFetching } = useSearchIndex(q);
  const isAction = q.startsWith(">");
  const cleaned = isAction ? q.slice(1).trim() : q.trim();

  const results = useMemo(() => {
    const term = cleaned.toLowerCase();
    let pool: Entry[] = isAction ? QUICK_ACTIONS : [...QUICK_ACTIONS, ...PAGES, ...remote];
    if (type !== "all") pool = pool.filter((p) => p.type === type);

    // Mock Test intents — turn free-text queries ("resume mock",
    // "full-length", "adaptive") into synthetic actions that publish a
    // launch payload and open the shared engine at /ai/mock-tests.
    const mockIntents: Entry[] = (type === "all" || type === "action")
      ? matchMockSearchIntents(term).map((intent, i) => ({
          id: `mock-intent-${i}`,
          label: intent.label,
          sub: intent.sub,
          to: "/ai/mock-tests",
          icon: GraduationCap,
          type: "action" as const,
          action: () => {
            publishLaunchPayload(intent.payload);
            navigate({ to: "/ai/mock-tests" });
          },
        }))
      : [];

    const filtered = !term
      ? pool.slice(0, 12)
      : pool
          .filter((p) => p.label.toLowerCase().includes(term) || p.sub?.toLowerCase().includes(term))
          .slice(0, 20);
    return [...mockIntents, ...filtered].slice(0, 24);
  }, [cleaned, type, remote, isAction, navigate]);

  useEffect(() => { setCursor(0); }, [q, type]);

  const go = (r: Entry) => {
    const next = [r.label, ...recent.filter((x) => x !== r.label)].slice(0, 6);
    setRecent(next);
    if (typeof window !== "undefined") localStorage.setItem(REC_LS, JSON.stringify(next));
    onClose();
    if (r.action) r.action();
    else navigate({ to: r.to });
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setCursor((c) => Math.min(c + 1, results.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setCursor((c) => Math.max(0, c - 1)); }
    else if (e.key === "Enter" && results[cursor]) { e.preventDefault(); go(results[cursor]); }
    else if (e.key === "Escape") { e.preventDefault(); onClose(); }
  };

  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search"
      className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-sm flex items-start justify-center pt-[10vh] px-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={onKey}
        className="w-full max-w-2xl bg-card border border-border rounded-3xl shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-3 px-5 py-4 border-b border-border">
          <Search className="size-5 text-muted-foreground" aria-hidden />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search anything — or type > for quick actions"
            className="flex-1 bg-transparent outline-none text-sm placeholder:text-muted-foreground"
            aria-label="Search"
          />
          {isFetching && (
            <span className="text-[10px] text-muted-foreground" aria-live="polite">Searching…</span>
          )}
          <kbd className="hidden sm:inline text-[10px] px-1.5 py-0.5 bg-muted rounded font-mono">ESC</kbd>
          <button onClick={onClose} aria-label="Close search"
            className="size-7 grid place-items-center rounded-full hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <div className="flex gap-1.5 overflow-x-auto px-4 py-2 border-b border-border" role="tablist" aria-label="Filter results">
          {TYPE_FILTERS.map((f) => (
            <button key={f.id} onClick={() => setType(f.id)} role="tab" aria-selected={type === f.id}
              className={`shrink-0 px-2.5 py-1 text-[11px] font-semibold rounded-full transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${type === f.id ? "bg-brand text-brand-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>
              {f.label}
            </button>
          ))}
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2" role="listbox" aria-label="Search results">
          {!q && recent.length > 0 && (
            <div className="px-3 py-2">
              <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-2">
                <Clock className="size-3" aria-hidden /> Recent
              </div>
              <div className="flex flex-wrap gap-1.5">
                {recent.map((r) => (
                  <button key={r} onClick={() => setQ(r)}
                    className="px-2.5 py-1 text-xs bg-muted rounded-full hover:bg-muted/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    {r}
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">
              {q ? `No results for "${q}"` : "Start typing to search…"}
            </div>
          ) : (
            <div className="space-y-1">
              {results.map((r, idx) => {
                const Icon = r.icon;
                const active = idx === cursor;
                return (
                  <button
                    key={r.id}
                    role="option"
                    aria-selected={active}
                    onMouseEnter={() => setCursor(idx)}
                    onClick={() => go(r)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition text-left focus:outline-none min-h-11 ${active ? "bg-muted" : "hover:bg-muted/60"}`}
                  >
                    <div className={`size-8 rounded-lg grid place-items-center ${r.type === "action" ? "bg-gradient-to-br from-blue-500 to-indigo-500 text-white" : "bg-brand-soft text-brand"}`}>
                      <Icon className="size-4" aria-hidden />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold truncate">
                        {highlight(r.label, cleaned)}
                      </div>
                      {r.sub && <div className="text-xs text-muted-foreground truncate">{r.sub}</div>}
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-semibold uppercase shrink-0">{r.type}</span>
                    <ArrowRight className={`size-3.5 text-muted-foreground transition ${active ? "opacity-100" : "opacity-0"}`} aria-hidden />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="border-t border-border px-4 py-2 text-[10px] text-muted-foreground flex items-center justify-between gap-2 flex-wrap">
          <span>
            <kbd className="px-1 py-0.5 bg-muted rounded font-mono">↑↓</kbd> navigate ·{" "}
            <kbd className="px-1 py-0.5 bg-muted rounded font-mono">↵</kbd> open ·{" "}
            <kbd className="px-1 py-0.5 bg-muted rounded font-mono">&gt;</kbd> actions
          </span>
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
      // "/" quick-open when not typing in an editable field
      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const t = e.target as HTMLElement | null;
        const tag = t?.tagName;
        const editable = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || t?.isContentEditable;
        if (!editable) { e.preventDefault(); setOpen(true); }
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  return { open, setOpen };
}
