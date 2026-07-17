import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { friendlyError } from "@/lib/ai-microcopy";
import { buildFlashcardBookletPDF } from "@/lib/pdf";
import {
  Sparkles,
  Layers,
  Plus,
  Search,
  Pin,
  PinOff,
  Trash2,
  Copy,
  Pencil,
  Star,
  Folder,
  FolderPlus,
  Upload,
  X,
  FileText,
  FileImage,
  FileType2,
  Wand2,
  ChevronLeft,
  ChevronRight,
  Shuffle,
  Play,
  Pause,
  Maximize2,
  Minimize2,
  RotateCw,
  ThumbsUp,
  ThumbsDown,
  HelpCircle,
  Download,
  Printer,
  FileDown,
  Brain,
  Flame,
  Target,
  Clock,
  TrendingUp,
  Award,
  Loader2,
  ArrowLeft,
  CheckCircle2,
  BookOpen,
  Hash,
  Image as ImageIcon,
  Calculator,
  ToggleLeft,
  Type,
  FileQuestion,
  Filter,
  ArrowUpDown,
  Menu,
  BarChart3,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import { RamanRecommends } from "@/components/ai/shared/raman-recommends";
import { RamanCardActions } from "@/components/ai/flashcards/raman-card-actions";
import { SourceBadge } from "@/components/ai/flashcards/source-badge";
import { FlashcardsAnalytics } from "@/components/ai/flashcards/analytics-view";
import { MarkdownView } from "@/components/ai/markdown-view";
import { AfterActivity } from "@/components/ai/shared/after-activity";
import { useStudioHandoff } from "@/components/ai/shared/use-studio-handoff";

// Adaptive typography for flashcards. Questions are the hero of the card and
// use a much larger scale than answers. Both sides shrink gracefully for long
// content and vertically center short content for a premium feel.
function questionTypography(text: string): {
  size: string;
  align: string;
  justify: string;
  leading: string;
} {
  const len = (text ?? "").trim().length;
  if (len > 300)
    return {
      size: "text-xl sm:text-2xl lg:text-3xl",
      align: "text-left",
      justify: "items-start justify-center",
      leading: "leading-snug",
    };
  if (len > 160)
    return {
      size: "text-2xl sm:text-3xl lg:text-4xl",
      align: "text-left",
      justify: "items-center justify-center",
      leading: "leading-snug",
    };
  if (len > 80)
    return {
      size: "text-3xl sm:text-4xl lg:text-5xl",
      align: "text-center",
      justify: "items-center justify-center",
      leading: "leading-tight",
    };
  return {
    size: "text-4xl sm:text-5xl lg:text-6xl",
    align: "text-center",
    justify: "items-center justify-center",
    leading: "leading-tight",
  };
}

function answerTypography(text: string): {
  size: string;
  align: string;
  justify: string;
  leading: string;
} {
  const len = (text ?? "").trim().length;
  if (len > 500)
    return {
      size: "text-base sm:text-lg lg:text-xl",
      align: "text-left",
      justify: "items-start justify-start",
      leading: "leading-relaxed",
    };
  if (len > 250)
    return {
      size: "text-lg sm:text-xl lg:text-2xl",
      align: "text-left",
      justify: "items-start justify-start",
      leading: "leading-relaxed",
    };
  if (len > 100)
    return {
      size: "text-xl sm:text-2xl lg:text-3xl",
      align: "text-left",
      justify: "items-center justify-center",
      leading: "leading-relaxed",
    };
  return {
    size: "text-2xl sm:text-3xl lg:text-4xl",
    align: "text-center",
    justify: "items-center justify-center",
    leading: "leading-snug",
  };
}
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import {
  recordLearningEvent,
  bumpChallengeProgress,
  syncMissionProgress,
} from "@/lib/learning-engine";
import { syncAfter } from "@/lib/sync-events";
import {
  reviewSrs,
  isDue,
  categorizeCard,
  CATEGORY_META,
  type SrsGrade,
  type SmartCategory,
} from "@/lib/srs";
import { buildDailySession, resolveDailyMinutes, type DailySessionPlan } from "@/lib/daily-session";
import { FloatingFocusButton } from "@/lib/focus-mode";
import {
  PageShell,
  PageHeader,
  Section,
  Disclosure,
  ListRow,
  PrimaryAction,
  PrimaryActionLink,
} from "@/components/canvas/studio-compat";

export const Route = createFileRoute("/_authenticated/ai/flashcards-studio")({
  head: () => ({ meta: [{ title: "Flashcards Studio — Anusandhan" }] }),
  component: FlashcardsStudio,
});

// ---------------- Types ----------------
type CardType = "definition" | "qa" | "fill" | "formula" | "image" | "tf" | "oneword";
type SourceType = "topic" | "notes" | "pdf" | "image" | "quiz";
type View = "library" | "create" | "study" | "stats" | "session";

const CARD_TYPES: { id: CardType; label: string; icon: any; desc: string }[] = [
  { id: "definition", label: "Definition", icon: BookOpen, desc: "Term → meaning" },
  { id: "qa", label: "Q & A", icon: HelpCircle, desc: "Question → answer" },
  { id: "fill", label: "Fill in the Blank", icon: Type, desc: "Complete the sentence" },
  { id: "formula", label: "Formula", icon: Calculator, desc: "Equations & rules" },
  { id: "image", label: "Image Card", icon: ImageIcon, desc: "Visual recall" },
  { id: "tf", label: "True / False", icon: ToggleLeft, desc: "Quick judgement" },
  { id: "oneword", label: "One-Word Recall", icon: Hash, desc: "Single-word answer" },
];

const SOURCES: { id: SourceType; label: string; icon: any; desc: string }[] = [
  { id: "topic", label: "Topic", icon: Sparkles, desc: "Just type a subject" },
  { id: "notes", label: "Notes", icon: FileText, desc: "Reuse your saved notes" },
  { id: "pdf", label: "PDF Upload", icon: FileType2, desc: "Documents up to 20MB" },
  { id: "image", label: "Image Upload", icon: FileImage, desc: "Snap a page or board" },
  { id: "quiz", label: "Quiz Results", icon: FileQuestion, desc: "Cards from your attempts" },
];

const ACCEPTED = ".pdf,.jpg,.jpeg,.png,.webp";

function fileIcon(name: string) {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (["jpg", "jpeg", "png", "webp"].includes(ext)) return FileImage;
  if (ext === "pdf") return FileType2;
  return FileText;
}

// ---------------- Placeholder generator ----------------
function makePlaceholderCards(opts: {
  topic: string;
  count: number;
  types: CardType[];
}): { card_type: CardType; front: string; back: string; hint?: string; formula?: string }[] {
  const { topic, count, types } = opts;
  const t = topic || "the topic";
  const pool: Record<CardType, { front: string; back: string; hint?: string; formula?: string }[]> =
    {
      definition: [
        {
          front: `Define: ${t}`,
          back: `${t} is a foundational concept covered in this deck.`,
          hint: "Think of the textbook definition.",
        },
        { front: `What does "${t}" mean?`, back: `A concise explanation of ${t} in context.` },
      ],
      qa: [
        {
          front: `What is the most important property of ${t}?`,
          back: `The defining property of ${t} explained.`,
        },
        {
          front: `Why is ${t} significant?`,
          back: `${t} matters because it underpins related ideas.`,
        },
      ],
      fill: [
        {
          front: `${t} is primarily used for ______.`,
          back: `Solving relevant problems in the subject.`,
        },
        { front: `The opposite of ${t} is ______.`, back: `Its conceptual counterpart.` },
      ],
      formula: [
        { front: `Key formula for ${t}`, back: `E = mc²`, formula: "E = mc^2" },
        { front: `Standard equation for ${t}`, back: `a² + b² = c²`, formula: "a^2 + b^2 = c^2" },
      ],
      image: [
        { front: `Identify the diagram of ${t}`, back: `The labelled illustration of ${t}.` },
      ],
      tf: [
        {
          front: `True or False: ${t} is universally constant.`,
          back: `False — it depends on context.`,
        },
        { front: `True or False: ${t} appears in standard syllabi.`, back: `True.` },
      ],
      oneword: [
        { front: `One word that best describes ${t}?`, back: `Essential.` },
        { front: `Synonym for ${t}?`, back: `Core.` },
      ],
    };
  const out: any[] = [];
  for (let i = 0; i < count; i++) {
    const ct = types[i % types.length];
    const sample = pool[ct][i % pool[ct].length];
    out.push({ card_type: ct, ...sample, front: `${sample.front}`, back: `${sample.back}` });
  }
  return out;
}

// ---------------- Component ----------------
function FlashcardsStudio() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [view, setView] = useState<View>("library");
  const [activeDeckId, setActiveDeckId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "reviewed" | "alpha">("newest");
  const [filterSubject, setFilterSubject] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [seedTopic, setSeedTopic] = useState<string>("");
  const [seedSource, setSeedSource] = useState<{
    source_type: string;
    source_id?: string | null;
    source_ref?: Record<string, any> | null;
  } | null>(null);

  // Universal LearningContext handoff — Raman / Notes / any module → Flashcards.
  const handoff = useStudioHandoff({
    source: "flashcards",
    onContext: (ctx) => {
      setSeedTopic(ctx.topic);
      setSeedSource({
        source_type: ctx.source,
        source_id: ctx.id,
        source_ref: { subject: ctx.subject, difficulty: ctx.difficulty },
      });
      setView("create");
    },
  });

  // Phase 4.3 — consume PDF selection handoff.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const { consumeSeed, seedTopic: makeSeedTopic } = await import("@/lib/pdf-handoff");
      const seed = consumeSeed("flashcards");
      if (!seed || cancelled) return;
      setSeedTopic(makeSeedTopic(seed));
      setSeedSource({
        source_type: "pdf",
        source_id: (seed as any).docId ?? null,
        source_ref: { title: seed.docTitle, page: (seed as any).page ?? null },
      });
      setView("create");
      toast.success(`Seeded from "${seed.docTitle}" — click Generate.`);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Phase 6.3 — accept cross-module handoff via URL search params.
  // e.g. /ai/flashcards-studio?from=notes&sid=<noteId>&title=Photosynthesis
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const from = params.get("from");
    if (!from) return;
    const sid = params.get("sid");
    const title = params.get("title") ?? "";
    const seedText = params.get("seed") ?? "";
    setSeedTopic(title || seedText);
    setSeedSource({
      source_type: from,
      source_id: sid,
      source_ref: {
        title: title || null,
        ...(params.get("page") ? { page: Number(params.get("page")) } : {}),
      },
    });
    setView("create");
    // Clear the URL so a refresh doesn't reseed.
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  // Decks
  const { data: decks = [], isLoading: decksLoading } = useQuery({
    queryKey: ["fc-decks", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_flashcard_decks")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: folders = [] } = useQuery({
    queryKey: ["fc-folders", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_flashcard_folders")
        .select("*")
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: reviews = [] } = useQuery({
    queryKey: ["fc-reviews", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("ai_flashcard_reviews").select("*");
      if (error) throw error;
      return data ?? [];
    },
  });

  // All cards across the user's decks — needed for a cross-deck daily session plan.
  const { data: allCards = [] } = useQuery({
    queryKey: ["fc-all-cards", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("ai_flashcards").select("id, deck_id");
      if (error) throw error;
      return data ?? [];
    },
  });

  // Today's mission → drives the session time budget.
  const { data: todayMission = null } = useQuery({
    queryKey: ["fc-today-mission", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const today = new Date().toISOString().slice(0, 10);
      const { data } = await supabase
        .from("daily_missions")
        .select("estimated_minutes")
        .eq("user_id", user!.id)
        .eq("mission_date", today)
        .maybeSingle();
      return data;
    },
  });

  // Learner profile → fallback source for daily study minutes.
  const { data: profileRow = null } = useQuery({
    queryKey: ["fc-profile-minutes", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("learner_profile")
        .eq("id", user!.id)
        .maybeSingle();
      return data;
    },
  });

  const targetMinutes = useMemo(
    () =>
      resolveDailyMinutes({
        todayMission,
        learnerProfile: (profileRow?.learner_profile ?? null) as {
          daily_study_minutes?: number | null;
        } | null,
        fallback: 10,
      }),
    [todayMission, profileRow],
  );

  const dailyPlan: DailySessionPlan = useMemo(
    () => buildDailySession({ cards: allCards as any, reviews: reviews as any, targetMinutes }),
    [allCards, reviews, targetMinutes],
  );

  const filteredDecks = useMemo(() => {
    let list = [...decks];
    if (search)
      list = list.filter((d: any) => d.title?.toLowerCase().includes(search.toLowerCase()));
    if (filterSubject) list = list.filter((d: any) => d.subject === filterSubject);
    list.sort((a: any, b: any) => {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      switch (sortBy) {
        case "oldest":
          return +new Date(a.created_at) - +new Date(b.created_at);
        case "alpha":
          return (a.title || "").localeCompare(b.title || "");
        case "reviewed":
          return (b.review_count || 0) - (a.review_count || 0);
        default:
          return +new Date(b.created_at) - +new Date(a.created_at);
      }
    });
    return list;
  }, [decks, search, filterSubject, sortBy]);

  const subjects = useMemo(
    () => Array.from(new Set(decks.map((d: any) => d.subject).filter(Boolean))),
    [decks],
  );

  // ----- Dashboard stats -----
  const stats = useMemo(() => {
    const totalCards = reviews.length;
    const mastered = reviews.filter((r: any) => r.level === "mastered").length;
    const totalReviews = reviews.reduce(
      (s: number, r: any) => s + (r.correct_count + r.incorrect_count),
      0,
    );
    const correct = reviews.reduce((s: number, r: any) => s + (r.correct_count || 0), 0);
    const accuracy = totalReviews ? Math.round((correct / totalReviews) * 100) : 0;
    const totalTime = reviews.reduce((s: number, r: any) => s + (r.time_spent_seconds || 0), 0);
    const avgTime = totalReviews ? Math.round(totalTime / totalReviews) : 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 7);
    const dailyReviews = reviews.filter(
      (r: any) => r.last_reviewed_at && new Date(r.last_reviewed_at) >= today,
    ).length;
    const weeklyReviews = reviews.filter(
      (r: any) => r.last_reviewed_at && new Date(r.last_reviewed_at) >= weekAgo,
    ).length;
    return {
      totalCards,
      decks: decks.length,
      mastered,
      dailyReviews,
      weeklyReviews,
      accuracy,
      avgTime,
    };
  }, [reviews, decks]);

  // ----- Mutations -----
  const updateDeck = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: any }) => {
      const { error } = await supabase.from("ai_flashcard_decks").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["fc-decks"] }),
  });

  const deleteDeck = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("ai_flashcard_decks").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Deck deleted");
      qc.invalidateQueries({ queryKey: ["fc-decks"] });
    },
  });

  const duplicateDeck = useMutation({
    mutationFn: async (id: string) => {
      if (!user) return;
      const src = decks.find((d: any) => d.id === id);
      if (!src) return;
      const { data: newDeck, error } = await supabase
        .from("ai_flashcard_decks")
        .insert({
          user_id: user.id,
          title: `${src.title} (Copy)`,
          description: src.description,
          source_type: src.source_type,
          subject: src.subject,
          settings: src.settings,
        })
        .select()
        .single();
      if (error) throw error;
      const { data: srcCards } = await supabase.from("ai_flashcards").select("*").eq("deck_id", id);
      if (srcCards && srcCards.length) {
        const copy = srcCards.map((c: any) => ({
          user_id: user.id,
          deck_id: newDeck.id,
          card_type: c.card_type,
          front: c.front,
          back: c.back,
          hint: c.hint,
          image_url: c.image_url,
          formula: c.formula,
          difficulty: c.difficulty,
          sort_order: c.sort_order,
        }));
        await supabase.from("ai_flashcards").insert(copy);
      }
    },
    onSuccess: () => {
      toast.success("Deck duplicated");
      qc.invalidateQueries({ queryKey: ["fc-decks"] });
    },
  });

  const createFolder = useMutation({
    mutationFn: async (name: string) => {
      if (!user) return;
      const { error } = await supabase
        .from("ai_flashcard_folders")
        .insert({ user_id: user.id, name });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Folder created");
      qc.invalidateQueries({ queryKey: ["fc-folders"] });
    },
  });

  // ----- Render -----
  if (view === "study" && activeDeckId) {
    return (
      <StudyMode
        deckId={activeDeckId}
        onExit={() => {
          setView("library");
          setActiveDeckId(null);
          qc.invalidateQueries({ queryKey: ["fc-reviews"] });
          qc.invalidateQueries({ queryKey: ["fc-decks"] });
        }}
      />
    );
  }

  if (view === "session") {
    return (
      <DailySessionMode
        plan={dailyPlan}
        onExit={() => {
          setView("library");
          qc.invalidateQueries({ queryKey: ["fc-reviews"] });
          qc.invalidateQueries({ queryKey: ["fc-all-cards"] });
        }}
      />
    );
  }

  if (view === "stats") {
    return (
      <AppShell>
        <FloatingFocusButton module="flashcards" />
        <FlashcardsAnalytics onExit={() => setView("library")} />
      </AppShell>
    );
  }

  if (view === "create") {
    return (
      <AppShell>
        {handoff.banner}
        <CreateDeckPanel
          onCancel={() => {
            setView("library");
            setSeedTopic("");
            setSeedSource(null);
          }}
          onCreated={(deckId) => {
            setActiveDeckId(deckId);
            setView("study");
            setSeedTopic("");
            setSeedSource(null);
          }}
          folders={folders}
          initialTopic={seedTopic}
          initialSource={seedSource}
        />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <PageShell>
        <PageHeader
          eyebrow="Flashcards"
          title="Study today"
          subtitle="Raman keeps your reviews on schedule. One tap to start."
          actions={
            <PrimaryAction onClick={() => setView("create")} icon={<Plus className="size-4" />}>
              New deck
            </PrimaryAction>
          }
        />

        {/* Daily Session — hero */}
        {dailyPlan.cards.length > 0 && (
          <section
            aria-labelledby="daily-heading"
            className="rounded-2xl border border-sky-500/30 bg-sky-500/5 p-5 sm:p-6"
          >
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sky-600 dark:text-sky-400 mb-2">
              Today's session
            </div>
            <h2
              id="daily-heading"
              className="font-heading text-xl sm:text-2xl font-semibold leading-tight"
            >
              {dailyPlan.cards.length} cards ready for review
            </h2>
            <div className="mt-4 grid grid-cols-3 gap-4 text-sm">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  Cards
                </div>
                <div className="mt-0.5 font-semibold">{dailyPlan.cards.length}</div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  Est. time
                </div>
                <div className="mt-0.5 font-semibold">~{dailyPlan.estimatedMinutes} min</div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  Retention
                </div>
                <div className="mt-0.5 font-semibold">{stats.accuracy}%</div>
              </div>
            </div>
            <div className="mt-5">
              <PrimaryAction
                onClick={() => setView("session")}
                size="lg"
                icon={<Play className="size-4" />}
              >
                Start reviewing
              </PrimaryAction>
            </div>
          </section>
        )}

        {/* Recent decks (pinned + recent) */}
        {filteredDecks.length > 0 && (
          <Section
            title="Recent decks"
            action={<span className="text-xs">{filteredDecks.length} total</span>}
          >
            <div className="relative mb-3">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground pointer-events-none" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search decks…"
                className="w-full pl-9 pr-3 py-2 text-sm bg-transparent border border-border/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <ul className="divide-y divide-border/60">
              {filteredDecks.slice(0, 12).map((deck: any) => {
                const deckReviews = reviews.filter((r: any) => r.deck_id === deck.id);
                const total = deckReviews.length;
                const mastered = deckReviews.filter((r: any) => r.level === "mastered").length;
                const mastery = total ? Math.round((mastered / total) * 100) : 0;
                const dueToday = deckReviews.filter((r: any) => isDue(r as any)).length;
                const meta = [
                  deck.subject || "General",
                  `${total} card${total === 1 ? "" : "s"}`,
                  dueToday > 0 ? `${dueToday} due today` : "All caught up",
                  `${mastery}% mastered`,
                ].join(" · ");
                return (
                  <li key={deck.id} className="group">
                    <ListRow
                      onClick={() => {
                        setActiveDeckId(deck.id);
                        setView("study");
                      }}
                      icon={
                        deck.pinned ? (
                          <Pin className="size-4 text-sky-500" />
                        ) : (
                          <Layers className="size-4" />
                        )
                      }
                      title={deck.title}
                      meta={meta}
                      trailing={
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                          <button
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              updateDeck.mutate({ id: deck.id, patch: { pinned: !deck.pinned } });
                            }}
                            aria-label={deck.pinned ? "Unpin" : "Pin"}
                            className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                          >
                            {deck.pinned ? (
                              <PinOff className="size-3.5" />
                            ) : (
                              <Pin className="size-3.5" />
                            )}
                          </button>
                          <button
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              if (confirm(`Delete "${deck.title}"?`)) deleteDeck.mutate(deck.id);
                            }}
                            aria-label="Delete"
                            className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      }
                    />
                  </li>
                );
              })}
            </ul>
          </Section>
        )}

        {filteredDecks.length === 0 && !decksLoading && (
          <EmptyState onCreate={() => setView("create")} />
        )}

        <Disclosure label="Analytics" hint="Cards, mastery, streak">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-1">
            <StatTile icon={Layers} label="Decks" value={stats.decks} tone="brand" />
            <StatTile icon={Brain} label="Total cards" value={stats.totalCards} tone="purple" />
            <StatTile icon={Award} label="Mastered" value={stats.mastered} tone="success" />
            <StatTile icon={Target} label="Accuracy" value={`${stats.accuracy}%`} tone="warning" />
            <StatTile icon={Flame} label="Today" value={stats.dailyReviews} tone="brand" />
            <StatTile
              icon={TrendingUp}
              label="This week"
              value={stats.weeklyReviews}
              tone="purple"
            />
            <StatTile icon={Clock} label="Avg / card" value={`${stats.avgTime}s`} tone="success" />
            <StatTile
              icon={Sparkles}
              label="Streak"
              value={`${stats.dailyReviews > 0 ? "🔥" : "—"}`}
              tone="warning"
            />
          </div>
          <div className="mt-4">
            <button
              onClick={() => setView("stats")}
              className="text-sm font-medium text-sky-600 hover:underline"
            >
              Open full analytics →
            </button>
          </div>
        </Disclosure>

        <Disclosure label="More" hint="Raman recommends">
          <RamanRecommends
            items={[
              {
                key: "notes",
                icon: "📝",
                label: "Generate notes",
                sub: "Rich study notes",
                to: "/ai/notes",
              },
              {
                key: "quiz",
                icon: "🧠",
                label: "Practice quiz",
                sub: "Test yourself",
                to: "/ai/quiz-studio",
              },
            ]}
          />
        </Disclosure>
      </PageShell>
    </AppShell>
  );
}

// ---------------- Sub-components ----------------
function StatTile({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: any;
  label: string;
  value: any;
  tone: string;
}) {
  const tones: Record<string, string> = {
    brand: "from-brand/15 to-brand/5 text-brand",
    purple: "from-purple-500/15 to-purple-500/5 text-purple-500",
    success: "from-success/15 to-success/5 text-success",
    warning: "from-warning/15 to-warning/5 text-warning",
  };
  return (
    <div className={`p-4 rounded-2xl border border-border bg-gradient-to-br ${tones[tone]}`}>
      <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider font-bold opacity-80">
        <Icon className="size-3.5" /> {label}
      </div>
      <div className="font-heading text-2xl font-bold mt-1 text-foreground">{value}</div>
    </div>
  );
}

function EmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="bg-card border border-dashed border-border rounded-3xl p-12 text-center">
      <div className="size-16 mx-auto rounded-2xl bg-brand-soft text-brand grid place-items-center mb-4">
        <Layers className="size-8" />
      </div>
      <h2 className="font-heading text-xl font-bold mb-2">No decks yet</h2>
      <p className="text-muted-foreground text-sm mb-6">
        Generate your first AI-powered deck from a topic, your notes, or any file.
      </p>
      <button
        onClick={onCreate}
        className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-brand text-brand-foreground font-semibold shadow-soft hover:opacity-90"
      >
        <Wand2 className="size-4" /> Generate a deck
      </button>
    </div>
  );
}

function DeckCard({
  deck,
  reviewsForDeck,
  onStudy,
  onPin,
  onFavorite,
  onRename,
  onDuplicate,
  onDelete,
}: any) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(deck.title);
  const total = reviewsForDeck.length;
  const mastered = reviewsForDeck.filter((r: any) => r.level === "mastered").length;
  const progress = total ? Math.round((mastered / total) * 100) : 0;
  return (
    <article className="group p-5 bg-card border border-border rounded-3xl hover:border-brand/40 hover:shadow-soft transition flex flex-col">
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          {deck.pinned && <Pin className="size-3.5 text-brand shrink-0" />}
          {deck.favorite && <Star className="size-3.5 text-warning fill-warning shrink-0" />}
          <span className="text-[10px] uppercase tracking-wider font-bold text-brand bg-brand-soft px-2 py-0.5 rounded-full">
            {deck.source_type}
          </span>
        </div>
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
          <button
            onClick={onPin}
            title="Pin"
            className="size-7 grid place-items-center rounded-lg hover:bg-muted"
          >
            {deck.pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
          </button>
          <button
            onClick={onFavorite}
            title="Favorite"
            className="size-7 grid place-items-center rounded-lg hover:bg-muted"
          >
            <Star className={`size-3.5 ${deck.favorite ? "fill-warning text-warning" : ""}`} />
          </button>
          <button
            onClick={() => setEditing(true)}
            title="Rename"
            className="size-7 grid place-items-center rounded-lg hover:bg-muted"
          >
            <Pencil className="size-3.5" />
          </button>
          <button
            onClick={onDuplicate}
            title="Duplicate"
            className="size-7 grid place-items-center rounded-lg hover:bg-muted"
          >
            <Copy className="size-3.5" />
          </button>
          <button
            onClick={onDelete}
            title="Delete"
            className="size-7 grid place-items-center rounded-lg hover:bg-destructive/15 hover:text-destructive"
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
      </div>
      {editing ? (
        <input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => {
            setEditing(false);
            if (title !== deck.title) onRename(title);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          }}
          className="font-heading text-lg font-bold bg-transparent border-b border-brand outline-none mb-2"
        />
      ) : (
        <h3 className="font-heading text-lg font-bold mb-1 line-clamp-2">{deck.title}</h3>
      )}
      {deck.description && (
        <p className="text-xs text-muted-foreground mb-3 line-clamp-2">{deck.description}</p>
      )}
      <div className="mt-auto pt-3 space-y-2">
        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <span>
            {total} card{total === 1 ? "" : "s"}
          </span>
          <span>{progress}% mastered</span>
        </div>
        <div className="h-1.5 bg-muted rounded-full overflow-hidden">
          <div className="h-full bg-brand transition-all" style={{ width: `${progress}%` }} />
        </div>
        <button
          onClick={onStudy}
          className="w-full mt-2 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-brand text-brand-foreground hover:opacity-90 font-semibold text-sm"
        >
          <Play className="size-3.5" /> Study
        </button>
      </div>
    </article>
  );
}

// ---------------- Create Panel ----------------
type CreateSeedSource = {
  source_type: string;
  source_id?: string | null;
  source_ref?: Record<string, any> | null;
} | null;
function CreateDeckPanel({
  onCancel,
  onCreated,
  folders,
  initialTopic,
  initialSource,
}: {
  onCancel: () => void;
  onCreated: (id: string) => void;
  folders: any[];
  initialTopic?: string;
  initialSource?: CreateSeedSource;
}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [source, setSource] = useState<SourceType>("topic");
  const [topic, setTopic] = useState(initialTopic ?? "");
  const [subject, setSubject] = useState("");
  const [count, setCount] = useState(10);
  const [types, setTypes] = useState<CardType[]>(["qa", "definition"]);
  const [folderId, setFolderId] = useState<string>("");
  const [uploads, setUploads] = useState<File[]>([]);
  const [notesText, setNotesText] = useState("");
  const [busy, setBusy] = useState(false);
  const dropRef = useRef<HTMLDivElement>(null);

  // pull Notes & quiz attempts as source pickers
  const { data: notes = [] } = useQuery({
    queryKey: ["src-ai-notes", user?.id],
    enabled: !!user && source === "notes",
    queryFn: async () => {
      const { data } = await supabase
        .from("ai_notes")
        .select("id,title,content")
        .order("created_at", { ascending: false })
        .limit(50);
      return data ?? [];
    },
  });

  const { data: attempts = [] } = useQuery({
    queryKey: ["src-quiz-attempts", user?.id],
    enabled: !!user && source === "quiz",
    queryFn: async () => {
      const { data } = await supabase
        .from("quiz_attempts")
        .select("id,quiz_id,score,correct_count,total_count,created_at")
        .order("created_at", { ascending: false })
        .limit(25);
      return data ?? [];
    },
  });

  function toggleType(t: CardType) {
    setTypes((cur) =>
      cur.includes(t) ? (cur.length > 1 ? cur.filter((x) => x !== t) : cur) : [...cur, t],
    );
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files);
    setUploads((u) => [...u, ...files]);
  }

  async function generate() {
    if (!user) return;
    const title =
      topic.trim() ||
      uploads[0]?.name?.replace(/\.[^.]+$/, "") ||
      (source === "notes" ? "From AI Notes" : "Untitled deck");
    if (!title) {
      toast.error("Add a topic or pick a source");
      return;
    }
    setBusy(true);
    try {
      // Upload any files to storage so the AI can ground on them.
      const attachments: { bucket: string; path: string; name: string; mimeType: string }[] = [];
      for (const f of uploads) {
        const path = `${user.id}/flash-${Date.now()}-${f.name}`;
        const { error: upErr } = await supabase.storage.from("tutor-uploads").upload(path, f);
        if (!upErr)
          attachments.push({
            bucket: "tutor-uploads",
            path,
            name: f.name,
            mimeType: f.type || "application/octet-stream",
          });
      }
      const promptExtras = notesText ? `Source text:\n${notesText}` : "";
      const { generateFlashcards } = await import("@/lib/ai.functions");
      const res: any = await generateFlashcards({
        data: {
          topic: title,
          prompt: promptExtras || undefined,
          count,
          attachments: attachments.length ? attachments : undefined,
        },
      });
      const aiCards = Array.isArray(res?.cards)
        ? res.cards.filter((c: any) => c?.front && c?.back)
        : [];

      // AI failed to produce real cards — surface a real error and let the user
      // retry from the same panel. Never insert placeholder decks silently or
      // navigate to an empty Flashcards screen.
      if (aiCards.length === 0) {
        throw new Error(
          "AI couldn't generate flashcards from this source. Please try again or refine your topic.",
        );
      }

      const { data: deck, error } = await supabase
        .from("ai_flashcard_decks")
        .insert({
          user_id: user.id,
          title: res?.title ?? title,
          description: `Generated from ${source}`,
          source_type: source,
          subject: subject || null,
          folder_id: folderId || null,
          source_meta: { count, types, file_names: uploads.map((f) => f.name) },
        })
        .select()
        .single();
      if (error) throw error;

      const cardSourceType = initialSource?.source_type ?? "manual";
      const cardSourceId = initialSource?.source_id ?? null;
      const cardSourceRef = initialSource?.source_ref ?? {};
      const rows = aiCards.map((c: any, i: number) => ({
        user_id: user.id,
        deck_id: deck.id,
        card_type: c.card_type ?? types[i % types.length] ?? "qa",
        front: String(c.front ?? ""),
        back: String(c.back ?? ""),
        hint: c.hint ?? null,
        formula: c.formula ?? null,
        sort_order: i,
        source_type: cardSourceType,
        source_id: cardSourceId,
        source_ref: cardSourceRef,
      }));
      const { error: e2 } = await supabase.from("ai_flashcards").insert(rows);
      if (e2) throw e2;

      toast.success(`${aiCards.length} flashcards created`, { description: res?.title ?? title });
      syncAfter(qc, "flashcards-created");
      onCreated(deck.id);
    } catch (e: any) {
      const fe = friendlyError(e?.code, e?.message);
      toast.error(fe.title, {
        description: fe.body,
        action: {
          label: "Retry",
          onClick: () => {
            void generate();
          },
        },
      });
      // Stay on the create panel — do NOT navigate to an empty flashcards view.
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto">
      <button
        onClick={onCancel}
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4"
      >
        <ArrowLeft className="size-4" /> Back to library
      </button>
      <div className="bg-card border border-border rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="size-11 rounded-2xl bg-brand text-white grid place-items-center">
            <Wand2 className="size-5" />
          </div>
          <div>
            <h2 className="font-heading text-2xl font-bold">Generate flashcards</h2>
            <p className="text-xs text-muted-foreground">
              Raman crafts cards from your source with active-recall prompts.
            </p>
          </div>
        </div>

        {/* Source picker */}
        <div className="mb-6">
          <div className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground mb-2">
            Source
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {SOURCES.map((s) => (
              <button
                key={s.id}
                onClick={() => setSource(s.id)}
                className={`p-3 rounded-2xl border text-left transition ${source === s.id ? "border-brand bg-brand-soft" : "border-border bg-card hover:border-brand/40"}`}
              >
                <s.icon
                  className={`size-4 mb-1.5 ${source === s.id ? "text-brand" : "text-muted-foreground"}`}
                />
                <div className="text-xs font-bold">{s.label}</div>
                <div className="text-[10px] text-muted-foreground line-clamp-2">{s.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Source-specific input */}
        {source === "topic" && (
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. Photosynthesis, Newton's laws, French Revolution…"
            className="w-full px-4 py-3 bg-background border border-border rounded-xl mb-4 focus:outline-none focus:ring-2 focus:ring-ring"
          />
        )}
        {source === "notes" && (
          <div className="mb-4 max-h-48 overflow-y-auto border border-border rounded-xl divide-y">
            {notes.length === 0 ? (
              <div className="p-4 text-sm text-muted-foreground">No saved Notes yet.</div>
            ) : (
              notes.map((n: any) => (
                <button
                  key={n.id}
                  onClick={() => {
                    setTopic(n.title);
                    setNotesText(n.content);
                  }}
                  className={`w-full text-left p-3 text-sm hover:bg-muted transition ${topic === n.title ? "bg-brand-soft" : ""}`}
                >
                  <div className="font-semibold">{n.title}</div>
                  <div className="text-xs text-muted-foreground line-clamp-1">{n.content}</div>
                </button>
              ))
            )}
          </div>
        )}
        {(source === "pdf" || source === "image") && (
          <div
            ref={dropRef}
            onDrop={onDrop}
            onDragOver={(e) => e.preventDefault()}
            className="mb-4 p-6 border-2 border-dashed border-border rounded-2xl text-center hover:border-brand transition"
          >
            <Upload className="size-8 mx-auto text-muted-foreground mb-2" />
            <p className="text-sm font-semibold">
              Drop {source === "pdf" ? "PDFs" : "images"} here
            </p>
            <label className="inline-block mt-2 text-xs text-brand hover:underline cursor-pointer">
              or browse files
              <input
                type="file"
                multiple
                accept={source === "pdf" ? ".pdf" : ".jpg,.jpeg,.png,.webp"}
                className="hidden"
                onChange={(e) => setUploads((u) => [...u, ...Array.from(e.target.files ?? [])])}
              />
            </label>
            {uploads.length > 0 && (
              <ul className="mt-4 text-left space-y-1">
                {uploads.map((f, i) => {
                  const Icon = fileIcon(f.name);
                  return (
                    <li key={i} className="flex items-center gap-2 text-sm">
                      <Icon className="size-4 text-muted-foreground" />
                      <span className="flex-1 truncate">{f.name}</span>
                      <button onClick={() => setUploads((u) => u.filter((_, j) => j !== i))}>
                        <X className="size-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
        {source === "quiz" && (
          <div className="mb-4 max-h-48 overflow-y-auto border border-border rounded-xl divide-y">
            {attempts.length === 0 ? (
              <div className="p-4 text-sm text-muted-foreground">No quiz attempts yet.</div>
            ) : (
              attempts.map((a: any) => (
                <button
                  key={a.id}
                  onClick={() => setTopic(`Quiz review (${a.correct_count}/${a.total_count})`)}
                  className="w-full text-left p-3 text-sm hover:bg-muted"
                >
                  <div className="font-semibold">
                    Attempt · {a.correct_count}/{a.total_count}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {new Date(a.created_at).toLocaleString()}
                  </div>
                </button>
              ))
            )}
          </div>
        )}

        {/* Card types */}
        <div className="mb-6">
          <div className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground mb-2">
            Card types
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {CARD_TYPES.map((t) => {
              const on = types.includes(t.id);
              return (
                <button
                  key={t.id}
                  onClick={() => toggleType(t.id)}
                  className={`p-3 rounded-xl border text-left transition ${on ? "border-brand bg-brand-soft" : "border-border hover:border-brand/40"}`}
                >
                  <t.icon
                    className={`size-4 mb-1 ${on ? "text-brand" : "text-muted-foreground"}`}
                  />
                  <div className="text-xs font-bold">{t.label}</div>
                  <div className="text-[10px] text-muted-foreground line-clamp-1">{t.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Options */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
          <label className="block">
            <span className="text-[10px] uppercase font-bold text-muted-foreground">Subject</span>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Physics"
              className="w-full mt-1 px-3 py-2 bg-background border border-border rounded-xl text-sm"
            />
          </label>
          <label className="block">
            <span className="text-[10px] uppercase font-bold text-muted-foreground">Cards</span>
            <input
              type="number"
              min={5}
              max={50}
              value={count}
              onChange={(e) => setCount(parseInt(e.target.value) || 10)}
              className="w-full mt-1 px-3 py-2 bg-background border border-border rounded-xl text-sm"
            />
          </label>
          <label className="block">
            <span className="text-[10px] uppercase font-bold text-muted-foreground">Folder</span>
            <select
              value={folderId}
              onChange={(e) => setFolderId(e.target.value)}
              className="w-full mt-1 px-3 py-2 bg-background border border-border rounded-xl text-sm"
            >
              <option value="">None</option>
              {folders.map((f: any) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 justify-end">
          <button
            onClick={onCancel}
            className="px-4 py-2.5 rounded-xl border border-border hover:bg-muted text-sm font-medium"
          >
            Cancel
          </button>
          <button
            onClick={generate}
            disabled={busy}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-brand text-brand-foreground font-semibold text-sm shadow-soft hover:opacity-90 disabled:opacity-60"
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
            Generate Deck
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------- Study Mode ----------------
function StudyMode({ deckId, onExit }: { deckId: string; onExit: () => void }) {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: deck } = useQuery({
    queryKey: ["fc-deck", deckId],
    queryFn: async () => {
      const { data } = await supabase
        .from("ai_flashcard_decks")
        .select("*")
        .eq("id", deckId)
        .single();
      return data;
    },
  });

  const { data: rawCards = [] } = useQuery({
    queryKey: ["fc-cards", deckId],
    queryFn: async () => {
      const { data } = await supabase
        .from("ai_flashcards")
        .select("*")
        .eq("deck_id", deckId)
        .order("sort_order");
      return data ?? [];
    },
  });

  const { data: reviews = [] } = useQuery({
    queryKey: ["fc-reviews-deck", deckId, user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("ai_flashcard_reviews")
        .select("*")
        .eq("deck_id", deckId);
      return data ?? [];
    },
  });

  const [order, setOrder] = useState<number[]>([]);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [shuffled, setShuffled] = useState(false);
  const [autoplay, setAutoplay] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [startedAt, setStartedAt] = useState(Date.now());
  const [sessionStartedAt] = useState(Date.now());
  const [stats, setStats] = useState({ correct: 0, incorrect: 0, time: 0 });
  const [dueOnly, setDueOnly] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<SmartCategory | "all">("all");
  const [preRecall, setPreRecall] = useState<null | "know" | "think" | "dunno">(null);
  const [confidence, setConfidence] = useState<null | 1 | 2 | 3 | 4>(null);
  const [exiting, setExiting] = useState(false);
  const [streak, setStreak] = useState(0);
  const [coachMsg, setCoachMsg] = useState<string>("Let's begin — take your time on each card.");
  const [ratingCoach, setRatingCoach] = useState<string | null>(null);
  const [streakBadge, setStreakBadge] = useState<string | null>(null);
  const [sessionLog, setSessionLog] = useState<
    Array<{
      cardId: string;
      front: string;
      kind: SrsGrade;
      subject: string | null;
      correct: number;
      confidence: number | null;
    }>
  >([]);
  const [summary, setSummary] = useState<null | {
    reviewed: number;
    correct: number;
    incorrect: number;
    accuracy: number;
    totalSec: number;
    strong: string[];
    weak: string[];
    avgConfidence: number | null;
  }>(null);

  const categoryByCard = useMemo(() => {
    const m = new Map<string, SmartCategory>();
    const reviewByCard = new Map(reviews.map((r: any) => [r.card_id, r]));
    for (const c of rawCards) m.set(c.id, categorizeCard(reviewByCard.get(c.id) ?? null));
    return m;
  }, [rawCards, reviews]);

  const categoryCounts = useMemo(() => {
    const counts: Record<SmartCategory, number> = {
      critical: 0,
      high_risk: 0,
      due: 0,
      recent: 0,
      mastered: 0,
      new: 0,
    };
    for (const cat of categoryByCard.values()) counts[cat]++;
    return counts;
  }, [categoryByCard]);

  useEffect(() => {
    const reviewByCard = new Map(reviews.map((r: any) => [r.card_id, r]));
    const indices = rawCards
      .map((_, i) => i)
      .filter((i) => {
        const card = rawCards[i];
        if (categoryFilter !== "all" && categoryByCard.get(card.id) !== categoryFilter)
          return false;
        if (dueOnly) {
          const r: any = reviewByCard.get(card.id);
          return isDue(r?.next_review_at ?? null);
        }
        return true;
      });
    setOrder(indices);
    setIdx(0);
  }, [rawCards, reviews, dueOnly, categoryFilter, categoryByCard]);

  useEffect(() => {
    setFlipped(false);
    setStartedAt(Date.now());
    setPreRecall(null);
    setConfidence(null);
    setExiting(false);
  }, [idx]);

  // autoplay
  useEffect(() => {
    if (!autoplay) return;
    const t = setInterval(() => {
      setFlipped((f) => {
        if (!f) return true;
        setIdx((i) => (i + 1) % Math.max(order.length, 1));
        return false;
      });
    }, 3500);
    return () => clearInterval(t);
  }, [autoplay, order.length]);

  // keyboard
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") prev();
      else if (e.key === " ") {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (flipped && e.key === "1") rate("again");
      else if (flipped && e.key === "2") rate("hard");
      else if (flipped && e.key === "3") rate("good");
      else if (flipped && e.key === "4") rate("easy");
      else if (e.key === "s" || e.key === "S") shuffle();
      else if (e.key === "f" || e.key === "F") setFullscreen((v) => !v);
      else if (e.key === "Escape") {
        if (fullscreen) setFullscreen(false);
        else onExit();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order, idx, fullscreen, flipped]);

  const card = order.length ? rawCards[order[idx] ?? 0] : null;
  const progress = order.length ? Math.round(((idx + 1) / order.length) * 100) : 0;

  function next() {
    setIdx((i) => Math.min(order.length - 1, i + 1));
  }
  function prev() {
    setIdx((i) => Math.max(0, i - 1));
  }
  function shuffle() {
    setShuffled(true);
    const arr = [...order];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    setOrder(arr);
    setIdx(0);
  }
  function randomJump() {
    if (order.length < 2) return;
    let n;
    do {
      n = Math.floor(Math.random() * order.length);
    } while (n === idx);
    setIdx(n);
  }

  async function rate(kind: SrsGrade) {
    if (!card || !user) return;

    // Coach acknowledgement shown briefly while the card slides out.
    const coachByGrade: Record<SrsGrade, string> = {
      again: "No worries — we'll revisit this soon. Every attempt trains memory.",
      hard: "Almost there. One more review should lock it in.",
      good: "Nice work — your memory is strengthening.",
      easy: "Excellent! This concept looks mastered.",
    };
    setRatingCoach(coachByGrade[kind]);
    setExiting(true);
    await new Promise((r) => setTimeout(r, 260));
    const elapsed = Math.round((Date.now() - startedAt) / 1000);
    const prior: any = reviews.find((r: any) => r.card_id === card.id);
    const srs = reviewSrs(prior, kind);
    const subjectLabel = (deck as any)?.subject ?? null;

    setStats((s) => ({
      correct: s.correct + srs.correct,
      incorrect: s.incorrect + (srs.correct ? 0 : 1),
      time: s.time + elapsed,
    }));
    setSessionLog((log) => [
      ...log,
      {
        cardId: card.id,
        front: card.front,
        kind,
        subject: subjectLabel,
        correct: srs.correct,
        confidence,
      },
    ]);

    // Streak + reward badge
    const newStreak = srs.correct ? streak + 1 : 0;
    setStreak(newStreak);
    if (newStreak === 3) setStreakBadge("🔥 3 in a row");
    else if (newStreak === 7) setStreakBadge("🔥 7 in a row — on fire!");
    else if (newStreak === 10) setStreakBadge("🏆 10 in a row — legendary");
    if (newStreak >= 3) setTimeout(() => setStreakBadge(null), 1600);

    // Next coach message for the upcoming card
    const remaining = order.length - (idx + 1) - 1;
    if (remaining === 0) setCoachMsg("Last card — finish strong!");
    else if (newStreak >= 5) setCoachMsg(`🌟 Great! You're on a ${newStreak}-card streak.`);
    else if (kind === "again") setCoachMsg("🧠 Let's slow down and lock this in.");
    else if (kind === "easy") setCoachMsg("💪 Confidence is rising — keep the rhythm.");
    else if (remaining <= 3)
      setCoachMsg(`🔥 Only ${remaining} card${remaining === 1 ? "" : "s"} left!`);
    else setCoachMsg("🎯 Steady progress. Trust the process.");

    await supabase.from("ai_flashcard_reviews").upsert(
      {
        user_id: user.id,
        card_id: card.id,
        deck_id: deckId,
        status: srs.status,
        level: srs.level,
        ease: srs.ease,
        interval_days: srs.interval_days,
        repetitions: srs.repetitions,
        stability: srs.stability,
        difficulty: srs.difficulty,
        retention: srs.retention,
        correct_count: (prior?.correct_count ?? 0) + srs.correct,
        incorrect_count: (prior?.incorrect_count ?? 0) + (srs.correct ? 0 : 1),
        time_spent_seconds: (prior?.time_spent_seconds ?? 0) + elapsed,
        last_rating: kind,
        next_review_at: srs.next_review_at,
        last_reviewed_at: new Date().toISOString(),
      },
      { onConflict: "user_id,card_id" },
    );

    await supabase
      .from("ai_flashcard_decks")
      .update({ review_count: (deck?.review_count ?? 0) + 1 })
      .eq("id", deckId);
    qc.invalidateQueries({ queryKey: ["fc-reviews-deck", deckId] });
    void (async () => {
      await recordLearningEvent({
        event_type: "flashcard_reviewed",
        source: "flashcards-studio",
        subject: deck?.subject ?? null,
        topic: null,
        score: srs.correct * 100,
        duration_seconds: elapsed,
        metadata: {
          deck_id: deckId,
          card_id: card.id,
          rating: kind,
          ease: srs.ease,
          interval_days: srs.interval_days,
        },
      });
      await bumpChallengeProgress("flashcards");
      await syncMissionProgress();
    })();

    setRatingCoach(null);
    setFlipped(false);
    if (idx < order.length - 1) next();
    else {
      const totalSec = Math.round((Date.now() - sessionStartedAt) / 1000);
      const log = [
        ...sessionLog,
        {
          cardId: card.id,
          front: card.front,
          kind,
          subject: subjectLabel,
          correct: srs.correct,
          confidence,
        },
      ];
      const bySubject = new Map<string, { c: number; t: number }>();
      for (const e of log) {
        const key = e.subject ?? "General";
        const cur = bySubject.get(key) ?? { c: 0, t: 0 };
        cur.c += e.correct;
        cur.t += 1;
        bySubject.set(key, cur);
      }
      const ranked = [...bySubject.entries()].map(([k, v]) => ({ k, acc: v.t ? v.c / v.t : 0 }));
      const strong = ranked.filter((r) => r.acc >= 0.7).map((r) => r.k);
      const weak = ranked.filter((r) => r.acc < 0.5).map((r) => r.k);
      const confVals = log
        .map((e) => e.confidence)
        .filter((v): v is number => typeof v === "number");
      const avgConfidence = confVals.length
        ? confVals.reduce((a, b) => a + b, 0) / confVals.length
        : null;
      const correct = stats.correct + srs.correct;
      const incorrect = stats.incorrect + (srs.correct ? 0 : 1);
      setSummary({
        reviewed: log.length,
        correct,
        incorrect,
        accuracy: log.length ? Math.round((correct / log.length) * 100) : 0,
        totalSec,
        strong,
        weak,
        avgConfidence,
      });
    }
  }

  async function exportPDF() {
    const d = deck as any;
    const qrUrl =
      typeof window !== "undefined" && d?.id
        ? `${window.location.origin}/ai/flashcards-studio?deck=${d.id}`
        : undefined;
    const pdf = await buildFlashcardBookletPDF({
      title: d?.title ?? "Flashcards",
      subject: d?.subject ?? undefined,
      chapter: d?.chapter ?? undefined,
      difficulty: d?.difficulty ?? undefined,
      qrUrl,
      cards: rawCards.map((c: any) => ({
        front: c.front,
        back: c.back,
        hint: c.hint,
        card_type: c.card_type,
        difficulty: c.difficulty,
      })),
    });
    pdf.save(d?.title ?? "deck");
  }

  function exportCSV() {
    const rows = [
      ["type", "front", "back", "hint"],
      ...rawCards.map((c: any) => [c.card_type, c.front, c.back, c.hint ?? ""]),
    ];
    const csv = rows
      .map((r) => r.map((s) => `"${String(s).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${deck?.title ?? "deck"}.csv`;
    a.click();
  }

  function exportMD() {
    const md =
      `# ${deck?.title ?? "Deck"}\n\n` +
      rawCards
        .map(
          (c: any, i: number) =>
            `### ${i + 1}. ${c.front}\n\n${c.back}${c.hint ? `\n\n_Hint: ${c.hint}_` : ""}\n`,
        )
        .join("\n");
    const blob = new Blob([md], { type: "text/markdown" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${deck?.title ?? "deck"}.md`;
    a.click();
  }

  function printCards() {
    window.print();
  }

  if (!card) {
    if ((dueOnly || categoryFilter !== "all") && rawCards.length > 0) {
      const label =
        categoryFilter === "all" ? "due" : CATEGORY_META[categoryFilter].label.toLowerCase();
      return (
        <AppShell>
          <div className="text-center py-20 max-w-md mx-auto">
            <CheckCircle2 className="size-10 mx-auto text-success mb-3" />
            <h2 className="font-heading text-xl font-bold mb-1">All caught up!</h2>
            <p className="text-muted-foreground text-sm mb-5">
              No {label} cards in this deck right now.
            </p>
            <div className="flex items-center justify-center gap-2">
              <button
                onClick={() => {
                  setDueOnly(false);
                  setCategoryFilter("all");
                }}
                className="px-4 py-2 rounded-xl bg-brand text-white text-sm font-semibold"
              >
                Study all cards
              </button>
              <button
                onClick={onExit}
                className="px-4 py-2 rounded-xl border border-border text-sm font-semibold"
              >
                Back to library
              </button>
            </div>
          </div>
        </AppShell>
      );
    }
    return (
      <AppShell>
        <div className="text-center py-20">
          <Loader2 className="size-8 mx-auto animate-spin text-brand mb-3" />
          <p className="text-muted-foreground">Loading deck…</p>
        </div>
      </AppShell>
    );
  }

  const body = (
    <div className={fullscreen ? "fixed inset-0 z-50 bg-background overflow-y-auto" : ""}>
      <div className={fullscreen ? "max-w-3xl mx-auto p-6" : ""}>
        {/* top bar */}
        <header className="flex items-center justify-between gap-3 mb-4">
          <button
            onClick={onExit}
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" /> Exit
          </button>
          <div className="flex-1 mx-4 hidden sm:block">
            <h2 className="font-heading text-lg font-bold truncate">{deck?.title}</h2>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setDueOnly((v) => !v)}
              title="Due only"
              className={`h-9 px-2.5 rounded-lg border border-border hover:bg-muted text-xs font-semibold ${dueOnly ? "bg-brand-soft text-brand border-brand/30" : ""}`}
            >
              Due only
            </button>
            <button
              onClick={shuffle}
              title="Shuffle (S)"
              className={`size-9 grid place-items-center rounded-lg border border-border hover:bg-muted ${shuffled ? "text-brand" : ""}`}
            >
              <Shuffle className="size-4" />
            </button>
            <button
              onClick={randomJump}
              title="Random"
              className="size-9 grid place-items-center rounded-lg border border-border hover:bg-muted"
            >
              <RotateCw className="size-4" />
            </button>
            <button
              onClick={() => setAutoplay((v) => !v)}
              title="Autoplay"
              className={`size-9 grid place-items-center rounded-lg border border-border hover:bg-muted ${autoplay ? "text-brand" : ""}`}
            >
              {autoplay ? <Pause className="size-4" /> : <Play className="size-4" />}
            </button>
            <button
              onClick={() => setFullscreen((v) => !v)}
              title="Fullscreen (F)"
              className="size-9 grid place-items-center rounded-lg border border-border hover:bg-muted"
            >
              {fullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
            </button>
          </div>
        </header>

        {/* smart categories */}
        <div className="mb-4 -mx-1 flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {(
            [
              ["all", "All", "🎯", rawCards.length],
              [
                "critical",
                CATEGORY_META.critical.label,
                CATEGORY_META.critical.icon,
                categoryCounts.critical,
              ],
              [
                "high_risk",
                CATEGORY_META.high_risk.label,
                CATEGORY_META.high_risk.icon,
                categoryCounts.high_risk,
              ],
              ["due", CATEGORY_META.due.label, CATEGORY_META.due.icon, categoryCounts.due],
              [
                "recent",
                CATEGORY_META.recent.label,
                CATEGORY_META.recent.icon,
                categoryCounts.recent,
              ],
              [
                "mastered",
                CATEGORY_META.mastered.label,
                CATEGORY_META.mastered.icon,
                categoryCounts.mastered,
              ],
              ["new", CATEGORY_META.new.label, CATEGORY_META.new.icon, categoryCounts.new],
            ] as const
          ).map(([key, label, icon, count]) => {
            const active = categoryFilter === key;
            return (
              <button
                key={key}
                onClick={() => setCategoryFilter(key as SmartCategory | "all")}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 h-8 rounded-full border text-xs font-semibold transition ${
                  active
                    ? "bg-brand text-white border-brand"
                    : "bg-card border-border hover:bg-muted"
                }`}
              >
                <span>{icon}</span>
                <span>{label}</span>
                <span
                  className={`text-[10px] px-1.5 rounded-full ${active ? "bg-white/20" : "bg-muted text-muted-foreground"}`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Raman Coach Bar */}
        <div
          className="mb-3 rounded-2xl border border-border bg-gradient-to-br from-brand-soft/60 to-transparent px-4 py-2.5 flex items-center gap-3 motion-safe:animate-fade-in"
          aria-live="polite"
        >
          <div className="size-8 rounded-full bg-brand text-white grid place-items-center shrink-0 text-xs font-black">
            R
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] uppercase tracking-widest font-bold text-brand">
              Raman Coach
            </div>
            <div className="text-sm font-medium truncate">{ratingCoach ?? coachMsg}</div>
          </div>
          {streak >= 2 && (
            <span className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-full bg-warning/15 text-warning text-[11px] font-bold">
              🔥 {streak}
            </span>
          )}
        </div>

        {/* progress */}
        {(() => {
          const reviewedNow = stats.correct + stats.incorrect;
          const avgSec = reviewedNow > 0 ? stats.time / reviewedNow : 15;
          const remainingCards = Math.max(0, order.length - (idx + 1));
          const etaSec = Math.round(avgSec * (remainingCards + (flipped ? 0 : 1)));
          const etaLabel =
            etaSec < 60 ? `${etaSec}s left` : `~${Math.max(1, Math.round(etaSec / 60))} min left`;
          const category = categoryByCard.get(card.id);
          const meta = category ? CATEGORY_META[category] : null;
          const difficulty: { label: string; cls: string } =
            category === "mastered"
              ? { label: "🟢 Easy", cls: "bg-success/15 text-success" }
              : category === "high_risk"
                ? { label: "🟠 Challenging", cls: "bg-warning/15 text-warning" }
                : category === "critical"
                  ? { label: "🔴 High Risk", cls: "bg-destructive/15 text-destructive" }
                  : category === "due"
                    ? { label: "⚡ Frequently reviewed", cls: "bg-brand-soft text-brand" }
                    : category === "new"
                      ? { label: "✨ New card", cls: "bg-muted text-muted-foreground" }
                      : { label: "🟡 Moderate", cls: "bg-muted text-muted-foreground" };
          const subject = (deck as any)?.subject as string | null | undefined;
          const goalText = (card.front ?? "").trim().replace(/\s+/g, " ").slice(0, 90);
          return (
            <div className="mb-4 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] font-semibold">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {subject && (
                    <span className="px-2 py-0.5 rounded-full bg-brand-soft text-brand">
                      {subject}
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded-full bg-muted text-muted-foreground uppercase tracking-wider text-[10px]">
                    {card.card_type}
                  </span>
                  {meta && !flipped && (
                    <span className={`px-2 py-0.5 rounded-full ${difficulty.cls}`}>
                      {difficulty.label}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <span className="text-success">✓ {stats.correct}</span>
                  <span className="text-destructive">✗ {stats.incorrect}</span>
                  <span>·</span>
                  <span>{etaLabel}</span>
                </div>
              </div>
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>
                  Card {idx + 1} of {order.length}
                </span>
                <span className="tabular-nums">{progress}% complete</span>
              </div>
              <div className="h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-brand to-brand/70 transition-[width] duration-500 ease-out motion-reduce:transition-none"
                  style={{ width: `${progress}%` }}
                />
              </div>
              {!flipped && goalText && (
                <div className="text-[11px] text-muted-foreground italic pl-0.5">
                  <span className="font-bold not-italic text-foreground/70">Today's goal:</span>{" "}
                  Recall — {goalText}
                </div>
              )}
            </div>
          );
        })()}

        {/* Streak reward */}
        {streakBadge && (
          <div className="mb-3 rounded-2xl border border-warning/30 bg-warning/10 text-warning px-4 py-2 text-sm font-bold text-center motion-safe:animate-scale-in">
            {streakBadge}
          </div>
        )}

        {/* card */}
        <div
          className={`perspective mb-4 transition-all duration-200 ease-out motion-reduce:transition-none ${
            exiting
              ? "-translate-x-6 opacity-0 scale-[0.98]"
              : "translate-x-0 opacity-100 scale-100 motion-safe:animate-fade-in"
          }`}
          key={card.id}
        >
          <button
            onClick={() => setFlipped((f) => !f)}
            className="w-full min-h-[380px] sm:min-h-[460px] lg:min-h-[520px] relative transition-transform duration-[600ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none [transform-style:preserve-3d]"
            style={{ transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)" }}
          >
            {/* front */}
            <div className="absolute inset-0 rounded-3xl bg-brand text-white p-6 sm:p-10 lg:p-12 flex flex-col shadow-xl [backface-visibility:hidden]">
              <span
                aria-hidden
                className="absolute top-4 left-4 text-[9px] uppercase tracking-[0.18em] font-semibold px-2 py-0.5 rounded-full bg-white/15 text-white/80"
              >
                Q
              </span>
              <div
                className={`flex-1 min-h-0 overflow-y-auto flex ${questionTypography(card.front).justify} ${questionTypography(card.front).align} py-6`}
              >
                <div
                  className={`font-heading font-bold ${questionTypography(card.front).leading} ${questionTypography(card.front).size} break-words w-full tracking-tight`}
                >
                  {card.front}
                </div>
              </div>
              {card.hint && (
                <div className="mt-3 text-xs opacity-80 italic shrink-0 text-center">
                  💡 {card.hint}
                </div>
              )}
              <div className="mt-2 text-[11px] opacity-60 shrink-0 text-center">
                Tap or press Space to flip
              </div>
            </div>
            {/* back */}
            <div className="absolute inset-0 rounded-3xl bg-card border border-border p-6 sm:p-10 lg:p-12 flex flex-col shadow-xl [backface-visibility:hidden] [transform:rotateY(180deg)]">
              <span
                aria-hidden
                className="absolute top-4 left-4 text-[9px] uppercase tracking-[0.18em] font-semibold px-2 py-0.5 rounded-full bg-brand-soft text-brand"
              >
                A
              </span>
              <div
                className={`flex-1 min-h-0 overflow-y-auto flex ${answerTypography(card.back).justify} ${answerTypography(card.back).align} py-6`}
              >
                <div
                  className={`font-heading font-semibold text-foreground ${answerTypography(card.back).leading} ${answerTypography(card.back).size} break-words w-full [&_p]:mb-3 [&_p:last-child]:mb-0`}
                >
                  <MarkdownView text={card.back} />
                </div>
              </div>
              {card.formula && (
                <div className="mt-3 font-mono text-sm bg-brand-soft text-brand px-3 py-1.5 rounded-lg inline-block self-center shrink-0">
                  {card.formula}
                </div>
              )}
            </div>
          </button>
        </div>

        {/* Pre-flip active recall */}
        {!flipped && (
          <div className="mb-5 motion-safe:animate-fade-in">
            <div className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground text-center mb-2">
              Before you flip — try to recall
            </div>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Self-recall check">
              {(
                [
                  ["know", "✔ I know it", "bg-success/15 text-success hover:bg-success/25"],
                  ["think", "🤔 I think I know", "bg-brand-soft text-brand hover:bg-brand-soft/70"],
                  [
                    "dunno",
                    "❌ Don't know",
                    "bg-destructive/15 text-destructive hover:bg-destructive/25",
                  ],
                ] as const
              ).map(([k, label, cls]) => (
                <button
                  key={k}
                  onClick={() => {
                    setPreRecall(k as any);
                    setFlipped(true);
                  }}
                  aria-pressed={preRecall === k}
                  className={`py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition ${cls} ${preRecall === k ? "ring-2 ring-offset-1 ring-current" : ""}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Source + Raman actions (visible once flipped) */}
        {flipped && (
          <div className="mb-4 space-y-3 motion-safe:animate-fade-in">
            <div className="flex items-center gap-2 flex-wrap">
              <SourceBadge card={card} compact />
            </div>
            <RamanCardActions
              card={{ front: card.front, back: card.back, subject: (deck as any)?.subject ?? null }}
            />
          </div>
        )}

        {/* Confidence reflection */}
        {flipped && (
          <div className="mb-3 motion-safe:animate-fade-in">
            <div className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground text-center mb-2">
              How confident were you?
            </div>
            <div className="grid grid-cols-4 gap-2" role="group" aria-label="Confidence">
              {(
                [
                  [4, "😎", "Very"],
                  [3, "🙂", "Somewhat"],
                  [2, "😕", "Guess"],
                  [1, "😵", "No idea"],
                ] as const
              ).map(([v, emoji, label]) => (
                <button
                  key={v}
                  onClick={() => setConfidence(v as any)}
                  aria-pressed={confidence === v}
                  className={`py-2 rounded-xl text-xs font-semibold border transition flex flex-col items-center gap-0.5 ${
                    confidence === v
                      ? "bg-brand text-white border-brand"
                      : "bg-card border-border hover:bg-muted"
                  }`}
                >
                  <span className="text-base leading-none">{emoji}</span>
                  <span className="text-[10px] opacity-80">{label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* rating */}
        {flipped &&
          (() => {
            const prior: any = reviews.find((r: any) => r.card_id === card.id);
            const preview = (g: SrsGrade) => {
              const s = reviewSrs(prior, g);
              if (s.interval_days < 1) return "<1d";
              if (s.interval_days < 30) return `${s.interval_days}d`;
              if (s.interval_days < 365) return `${Math.round(s.interval_days / 30)}mo`;
              return `${Math.round(s.interval_days / 365)}y`;
            };
            const btn = (g: SrsGrade, label: string, key: string, cls: string) => (
              <button
                onClick={() => rate(g)}
                className={`py-3 rounded-xl font-bold text-sm flex flex-col items-center justify-center gap-0.5 ${cls}`}
              >
                <span>
                  {label} <span className="opacity-60 text-[10px]">[{key}]</span>
                </span>
                <span className="text-[10px] font-normal opacity-80">{preview(g)}</span>
              </button>
            );
            return (
              <div className="grid grid-cols-4 gap-2 mb-4 animate-fade-in">
                {btn(
                  "again",
                  "Again",
                  "1",
                  "bg-destructive/15 text-destructive hover:bg-destructive/25",
                )}
                {btn("hard", "Hard", "2", "bg-warning/15 text-warning hover:bg-warning/25")}
                {btn("good", "Good", "3", "bg-brand-soft text-brand hover:bg-brand-soft/70")}
                {btn("easy", "Easy", "4", "bg-success/15 text-success hover:bg-success/25")}
              </div>
            );
          })()}

        {/* nav */}
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={prev}
            disabled={idx === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border hover:bg-muted disabled:opacity-40 text-sm font-medium"
          >
            <ChevronLeft className="size-4" /> Previous
          </button>
          <span className="text-xs text-muted-foreground hidden sm:inline">
            Shortcuts: ← → Space 1 2 3 4 S F
          </span>
          <button
            onClick={next}
            disabled={idx === order.length - 1}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border hover:bg-muted disabled:opacity-40 text-sm font-medium"
          >
            Next <ChevronRight className="size-4" />
          </button>
        </div>

        {/* SRS panel */}
        <SRSPanel reviews={reviews} totalCards={rawCards.length} />

        {/* Export */}
        <div className="mt-6 p-4 bg-card border border-border rounded-2xl">
          <div className="text-[10px] uppercase font-bold text-muted-foreground mb-2">Export</div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={exportPDF}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border hover:bg-muted text-xs font-medium"
            >
              <FileDown className="size-3.5" /> PDF
            </button>
            <button
              onClick={printCards}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border hover:bg-muted text-xs font-medium"
            >
              <Printer className="size-3.5" /> Print
            </button>
            <button
              onClick={exportCSV}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border hover:bg-muted text-xs font-medium"
            >
              <Download className="size-3.5" /> CSV
            </button>
            <button
              onClick={exportMD}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border hover:bg-muted text-xs font-medium"
            >
              <FileText className="size-3.5" /> Markdown
            </button>
          </div>
        </div>
      </div>

      {summary && (
        <div
          className="fixed inset-0 z-[70] bg-background/80 backdrop-blur-sm grid place-items-center p-4 motion-safe:animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label="Session summary"
        >
          <div className="w-full max-w-lg rounded-3xl border border-border bg-card shadow-2xl p-6 sm:p-8 motion-safe:animate-scale-in">
            <div className="text-center mb-5">
              <div className="mx-auto size-12 rounded-2xl bg-brand text-white grid place-items-center font-black text-lg mb-2">
                R
              </div>
              <h3 className="font-heading text-2xl font-bold">Session complete</h3>
              <p className="text-sm text-muted-foreground mt-1">
                {summary.accuracy >= 80
                  ? "Superb focus today — memory is compounding."
                  : summary.accuracy >= 60
                    ? "Solid session. A short review will lock the tricky ones in."
                    : "Great effort. Tomorrow's review will make these stick."}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2 mb-4">
              <div className="rounded-xl bg-muted p-3 text-center">
                <div className="text-xl font-bold">{summary.reviewed}</div>
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  Reviewed
                </div>
              </div>
              <div className="rounded-xl bg-success/15 text-success p-3 text-center">
                <div className="text-xl font-bold">{summary.accuracy}%</div>
                <div className="text-[10px] uppercase tracking-wider">Accuracy</div>
              </div>
              <div className="rounded-xl bg-brand-soft text-brand p-3 text-center">
                <div className="text-xl font-bold">
                  {Math.floor(summary.totalSec / 60)}m {summary.totalSec % 60}s
                </div>
                <div className="text-[10px] uppercase tracking-wider">Time</div>
              </div>
            </div>
            {summary.avgConfidence !== null && (
              <div className="text-xs text-muted-foreground mb-3 text-center">
                📈 Average confidence:{" "}
                <b className="text-foreground">{summary.avgConfidence.toFixed(1)} / 4</b>
              </div>
            )}
            {summary.strong.length > 0 && (
              <div className="text-sm mb-1.5">
                <span className="font-bold text-success">Strong:</span> {summary.strong.join(", ")}
              </div>
            )}
            {summary.weak.length > 0 && (
              <div className="text-sm mb-3">
                <span className="font-bold text-warning">Needs review:</span>{" "}
                {summary.weak.join(", ")}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  setSummary(null);
                  setIdx(0);
                  setStats({ correct: 0, incorrect: 0, time: 0 });
                  setSessionLog([]);
                  setStreak(0);
                  setCoachMsg("Fresh round — let's go again.");
                }}
                className="py-2.5 rounded-xl bg-brand text-white text-sm font-bold hover:opacity-90"
              >
                🔄 Review again
              </button>
              <button
                onClick={() => {
                  setSummary(null);
                  setDueOnly(true);
                  setIdx(0);
                  setStats({ correct: 0, incorrect: 0, time: 0 });
                  setSessionLog([]);
                }}
                className="py-2.5 rounded-xl bg-warning/15 text-warning text-sm font-bold hover:bg-warning/25"
              >
                🎯 Weak cards
              </button>
              <button
                onClick={onExit}
                className="py-2.5 rounded-xl border border-border text-sm font-semibold hover:bg-muted"
              >
                📚 Study Hub
              </button>
              <button
                onClick={() => {
                  setSummary(null);
                  onExit();
                }}
                className="py-2.5 rounded-xl border border-border text-sm font-semibold hover:bg-muted"
              >
                Done
              </button>
            </div>
            <div className="mt-4">
              <AfterActivity
                kind="flashcards"
                title={(deck as any)?.title || "Flashcard session"}
                context={{
                  topic: (deck as any)?.title || undefined,
                  subject: (deck as any)?.subject || undefined,
                }}
                score={summary.accuracy / 100}
                durationMs={summary.totalSec * 1000}
                hint="Session complete — Raman suggests"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return fullscreen ? body : <AppShell>{body}</AppShell>;
}

function SRSPanel({ reviews, totalCards }: { reviews: any[]; totalCards: number }) {
  const counts = {
    new: totalCards - reviews.length,
    learning: reviews.filter((r) => r.level === "learning").length,
    reviewing: reviews.filter((r) => r.level === "reviewing").length,
    mastered: reviews.filter((r) => r.level === "mastered").length,
  };
  const mastery = totalCards ? Math.round((counts.mastered / totalCards) * 100) : 0;
  const upcoming = reviews
    .filter((r) => r.next_review_at)
    .sort((a, b) => +new Date(a.next_review_at) - +new Date(b.next_review_at))[0];

  return (
    <div className="p-5 bg-card border border-border rounded-2xl">
      <div className="flex items-center justify-between mb-3">
        <div className="font-heading text-sm font-bold flex items-center gap-2">
          <Brain className="size-4 text-brand" /> Spaced Repetition
        </div>
        <span className="text-xs text-muted-foreground">{mastery}% mastered</span>
      </div>
      <div className="grid grid-cols-4 gap-2 mb-3">
        {[
          { k: "new", label: "New", color: "bg-muted text-muted-foreground" },
          { k: "learning", label: "Learning", color: "bg-warning/15 text-warning" },
          { k: "reviewing", label: "Reviewing", color: "bg-brand-soft text-brand" },
          { k: "mastered", label: "Mastered", color: "bg-success/15 text-success" },
        ].map((s) => (
          <div key={s.k} className={`p-2 rounded-xl text-center ${s.color}`}>
            <div className="text-lg font-bold">{(counts as any)[s.k]}</div>
            <div className="text-[10px] uppercase tracking-wider font-bold">{s.label}</div>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          Next review: {upcoming ? new Date(upcoming.next_review_at).toLocaleDateString() : "—"}
        </span>
        <span>{reviews.length} reviewed</span>
      </div>
    </div>
  );
}

// ---------------- Daily Session Mode ----------------
function DailySessionMode({ plan, onExit }: { plan: DailySessionPlan; onExit: () => void }) {
  const { user } = useAuth();
  const qc = useQueryClient();

  const cardIds = useMemo(() => plan.cards.map((c) => c.card_id), [plan]);

  const { data: cards = [] } = useQuery({
    queryKey: ["fc-session-cards", cardIds.join(",")],
    enabled: cardIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("ai_flashcards").select("*").in("id", cardIds);
      const order = new Map(cardIds.map((id, i) => [id, i]));
      return (data ?? []).sort((a: any, b: any) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    },
  });

  const { data: reviews = [] } = useQuery({
    queryKey: ["fc-session-reviews", user?.id, cardIds.join(",")],
    enabled: !!user && cardIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("ai_flashcard_reviews")
        .select("*")
        .in("card_id", cardIds);
      return data ?? [];
    },
  });

  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [startedAt, setStartedAt] = useState(Date.now());
  const [sessionStartedAt] = useState(Date.now());
  const [stats, setStats] = useState({ correct: 0, incorrect: 0 });
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    setFlipped(false);
    setStartedAt(Date.now());
  }, [idx]);

  const card = cards[idx];
  const category = card ? plan.cards.find((c) => c.card_id === card.id)?.category : undefined;
  const progress = cards.length ? Math.round(((idx + 1) / cards.length) * 100) : 0;

  const rate = useCallback(
    async (kind: SrsGrade) => {
      if (!card || !user) return;
      const elapsed = Math.round((Date.now() - startedAt) / 1000);
      const prior: any = reviews.find((r: any) => r.card_id === card.id);
      const srs = reviewSrs(prior, kind);
      setStats((s) => ({
        correct: s.correct + srs.correct,
        incorrect: s.incorrect + (srs.correct ? 0 : 1),
      }));
      await supabase.from("ai_flashcard_reviews").upsert(
        {
          user_id: user.id,
          card_id: card.id,
          deck_id: card.deck_id,
          status: srs.status,
          level: srs.level,
          ease: srs.ease,
          interval_days: srs.interval_days,
          repetitions: srs.repetitions,
          stability: srs.stability,
          difficulty: srs.difficulty,
          retention: srs.retention,
          correct_count: (prior?.correct_count ?? 0) + srs.correct,
          incorrect_count: (prior?.incorrect_count ?? 0) + (srs.correct ? 0 : 1),
          time_spent_seconds: (prior?.time_spent_seconds ?? 0) + elapsed,
          last_rating: kind,
          next_review_at: srs.next_review_at,
          last_reviewed_at: new Date().toISOString(),
        },
        { onConflict: "user_id,card_id" },
      );
      void (async () => {
        await recordLearningEvent({
          event_type: "flashcard_reviewed",
          source: "flashcards-studio-session",
          subject: null,
          topic: null,
          score: srs.correct * 100,
          duration_seconds: elapsed,
          metadata: { deck_id: card.deck_id, card_id: card.id, rating: kind, session: "daily" },
        });
        await bumpChallengeProgress("flashcards");
        await syncMissionProgress();
      })();
      setFlipped(false);
      if (idx < cards.length - 1) setIdx(idx + 1);
      else setFinished(true);
    },
    [card, user, reviews, startedAt, idx, cards.length],
  );

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (finished) return;
      if (e.key === " ") {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (flipped && e.key === "1") rate("again");
      else if (flipped && e.key === "2") rate("hard");
      else if (flipped && e.key === "3") rate("good");
      else if (flipped && e.key === "4") rate("easy");
      else if (e.key === "Escape") onExit();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [flipped, finished, rate, onExit]);

  if (cardIds.length === 0) {
    return (
      <AppShell>
        <div className="text-center py-20 max-w-md mx-auto">
          <CheckCircle2 className="size-10 mx-auto text-success mb-3" />
          <h2 className="font-heading text-xl font-bold mb-1">Nothing to revise today</h2>
          <p className="text-muted-foreground text-sm mb-5">You're all caught up. Great work!</p>
          <button
            onClick={onExit}
            className="px-4 py-2 rounded-xl bg-brand text-white text-sm font-semibold"
          >
            Back to library
          </button>
        </div>
      </AppShell>
    );
  }

  if (finished || !card) {
    const totalSec = Math.round((Date.now() - sessionStartedAt) / 1000);
    return (
      <AppShell>
        <div className="text-center py-20 max-w-md mx-auto">
          <Award className="size-10 mx-auto text-brand mb-3" />
          <h2 className="font-heading text-2xl font-bold mb-1">Session complete</h2>
          <p className="text-muted-foreground text-sm mb-5">
            {stats.correct} correct · {stats.incorrect} to review · {Math.floor(totalSec / 60)}m{" "}
            {totalSec % 60}s
          </p>
          <button
            onClick={() => {
              qc.invalidateQueries({ queryKey: ["fc-reviews"] });
              onExit();
            }}
            className="px-4 py-2 rounded-xl bg-brand text-white text-sm font-semibold"
          >
            Back to library
          </button>
        </div>
      </AppShell>
    );
  }

  const catMeta = category ? CATEGORY_META[category] : null;

  return (
    <AppShell>
      <PageCanvas>
        <header className="flex items-center justify-between gap-3 mb-4">
          <button
            onClick={onExit}
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" /> Exit session
          </button>
          <div className="text-xs font-semibold text-muted-foreground">
            Raman's session · ~{plan.estimatedMinutes} min
          </div>
        </header>

        <div className="mb-3">
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1.5">
            <span>
              {idx + 1} / {cards.length}
            </span>
            <span className="flex items-center gap-3">
              <span className="text-success">✓ {stats.correct}</span>
              <span className="text-destructive">✗ {stats.incorrect}</span>
              {catMeta && (
                <span
                  className={`inline-flex items-center gap-1 px-2 h-5 rounded-full border text-[10px] font-bold ${catMeta.tone}`}
                >
                  <span>{catMeta.icon}</span>
                  <span>{catMeta.label}</span>
                </span>
              )}
            </span>
          </div>
          <div className="h-1.5 bg-muted rounded-full overflow-hidden">
            <div className="h-full bg-brand transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>

        <div className="perspective mb-6">
          <button
            onClick={() => setFlipped((f) => !f)}
            className="w-full min-h-[380px] sm:min-h-[460px] lg:min-h-[520px] relative transition-transform duration-[600ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none [transform-style:preserve-3d]"
            style={{ transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)" }}
          >
            <div className="absolute inset-0 rounded-3xl bg-brand text-white p-6 sm:p-10 lg:p-12 flex flex-col shadow-xl [backface-visibility:hidden]">
              <span
                aria-hidden
                className="absolute top-4 left-4 text-[9px] uppercase tracking-[0.18em] font-semibold px-2 py-0.5 rounded-full bg-white/15 text-white/80"
              >
                Q
              </span>
              <div
                className={`flex-1 min-h-0 overflow-y-auto flex ${questionTypography(card.front).justify} ${questionTypography(card.front).align} py-6`}
              >
                <div
                  className={`font-heading font-bold ${questionTypography(card.front).leading} ${questionTypography(card.front).size} break-words w-full tracking-tight`}
                >
                  {card.front}
                </div>
              </div>
              {card.hint && (
                <div className="mt-3 text-xs opacity-80 italic shrink-0 text-center">
                  💡 {card.hint}
                </div>
              )}
              <div className="mt-2 text-[11px] opacity-60 shrink-0 text-center">
                Tap or press Space to flip
              </div>
            </div>
            <div className="absolute inset-0 rounded-3xl bg-card border border-border p-6 sm:p-10 lg:p-12 flex flex-col shadow-xl [backface-visibility:hidden] [transform:rotateY(180deg)]">
              <span
                aria-hidden
                className="absolute top-4 left-4 text-[9px] uppercase tracking-[0.18em] font-semibold px-2 py-0.5 rounded-full bg-brand-soft text-brand"
              >
                A
              </span>
              <div
                className={`flex-1 min-h-0 overflow-y-auto flex ${answerTypography(card.back).justify} ${answerTypography(card.back).align} py-6`}
              >
                <div
                  className={`font-heading font-semibold text-foreground ${answerTypography(card.back).leading} ${answerTypography(card.back).size} break-words w-full [&_p]:mb-3 [&_p:last-child]:mb-0`}
                >
                  <MarkdownView text={card.back} />
                </div>
              </div>
              {card.formula && (
                <div className="mt-3 font-mono text-sm bg-brand-soft text-brand px-3 py-1.5 rounded-lg inline-block self-center shrink-0">
                  {card.formula}
                </div>
              )}
            </div>
          </button>
        </div>

        {flipped && (
          <div className="mb-4 space-y-3 motion-safe:animate-fade-in">
            <div className="flex items-center gap-2 flex-wrap">
              <SourceBadge card={card} compact />
            </div>
            <RamanCardActions card={{ front: card.front, back: card.back }} />
          </div>
        )}

        {flipped &&
          (() => {
            const prior: any = reviews.find((r: any) => r.card_id === card.id);
            const preview = (g: SrsGrade) => {
              const s = reviewSrs(prior, g);
              if (s.interval_days < 1) return "<1d";
              if (s.interval_days < 30) return `${s.interval_days}d`;
              if (s.interval_days < 365) return `${Math.round(s.interval_days / 30)}mo`;
              return `${Math.round(s.interval_days / 365)}y`;
            };
            const btn = (g: SrsGrade, label: string, key: string, cls: string) => (
              <button
                onClick={() => rate(g)}
                className={`py-3 rounded-xl font-bold text-sm flex flex-col items-center justify-center gap-0.5 ${cls}`}
              >
                <span>
                  {label} <span className="opacity-60 text-[10px]">[{key}]</span>
                </span>
                <span className="text-[10px] font-normal opacity-80">{preview(g)}</span>
              </button>
            );
            return (
              <div className="grid grid-cols-4 gap-2 mb-4 animate-fade-in">
                {btn(
                  "again",
                  "Again",
                  "1",
                  "bg-destructive/15 text-destructive hover:bg-destructive/25",
                )}
                {btn("hard", "Hard", "2", "bg-warning/15 text-warning hover:bg-warning/25")}
                {btn("good", "Good", "3", "bg-brand-soft text-brand hover:bg-brand-soft/70")}
                {btn("easy", "Easy", "4", "bg-success/15 text-success hover:bg-success/25")}
              </div>
            );
          })()}
      </PageCanvas>
    </AppShell>
  );
}
