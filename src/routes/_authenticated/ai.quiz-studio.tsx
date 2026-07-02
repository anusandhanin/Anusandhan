import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Wand2, Sparkles, Loader2, Upload, FileText, Image as ImageIcon, X,
  Search, Pin, PinOff, Trash2, Pencil, FolderPlus, Folder, Plus,
  ChevronLeft, ChevronRight, Flag, Pause, Play, Maximize2, Minimize2,
  Timer as TimerIcon, Check, AlertCircle, BookOpen, Trophy, Flame, Award,
  Download, Printer, Share2, ArrowLeft, BarChart3, ListChecks,
} from "lucide-react";
import { toast } from "sonner";
import { friendlyError } from "@/lib/ai-microcopy";
import { AppShell } from "@/components/site/app-shell";
import { RamanRecommends } from "@/components/ai/shared/raman-recommends";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import jsPDF from "jspdf";

export const Route = createFileRoute("/_authenticated/ai/quiz-studio")({
  head: () => ({ meta: [{ title: "AI Quiz Studio — Anusandhan" }] }),
  component: QuizStudio,
});

type View = "library" | "create" | "runner" | "results";
type QType = "mcq" | "true_false" | "fill_blank" | "match" | "short" | "long" | "numerical";

interface QuizQuestion {
  id: string;
  type: QType;
  prompt: string;
  options?: string[];
  pairs?: { left: string; right: string }[];
  answer: string | number | string[];
  explanation: string;
  steps?: string[];
  concept?: string;
  revision?: string;
  topic?: string;
  difficulty?: "easy" | "medium" | "hard";
}

interface QuizSettings {
  source_type: "topic" | "text" | "notes" | "file";
  topic?: string;
  text?: string;
  note_id?: string;
  types: QType[];
  difficulty: "easy" | "medium" | "hard" | "mixed";
  count: number;
  time_limit_minutes: number;
  subject?: string;
  grade?: string;
  language: string;
  randomize_questions: boolean;
  randomize_options: boolean;
}

interface QuizRow {
  id: string;
  title: string;
  source_type: string;
  source_content: string | null;
  attachments: any[];
  settings: QuizSettings;
  questions: QuizQuestion[];
  pinned: boolean;
  folder_id: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

const QUESTION_TYPES: { value: QType; label: string }[] = [
  { value: "mcq", label: "Multiple Choice" },
  { value: "true_false", label: "True / False" },
  { value: "fill_blank", label: "Fill in the Blanks" },
  { value: "match", label: "Match the Following" },
  { value: "short", label: "Short Answer" },
  { value: "long", label: "Long Answer" },
  { value: "numerical", label: "Numerical Problems" },
];

function QuizStudio() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [view, setView] = useState<View>("library");
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);
  const [activeAttemptId, setActiveAttemptId] = useState<string | null>(null);

  const { data: quizzes = [] } = useQuery({
    queryKey: ["aiq-quizzes", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_generated_quizzes")
        .select("*")
        .order("pinned", { ascending: false })
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data as unknown as QuizRow[];
    },
  });

  const { data: folders = [] } = useQuery({
    queryKey: ["aiq-folders", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_quiz_folders")
        .select("*")
        .order("created_at");
      if (error) throw error;
      return data ?? [];
    },
  });

  const activeQuiz = quizzes.find((q) => q.id === activeQuizId) ?? null;

  return (
    <AppShell>
      {view === "library" && (
        <LibraryView
          quizzes={quizzes}
          folders={folders as any[]}
          onCreate={() => setView("create")}
          onOpenResume={async (q) => {
            if (!user) return;
            // find in-progress attempt
            const { data } = await supabase
              .from("ai_quiz_attempts")
              .select("*")
              .eq("quiz_id", q.id)
              .eq("user_id", user.id)
              .eq("status", "in_progress")
              .order("created_at", { ascending: false })
              .limit(1);
            let attemptId = data?.[0]?.id;
            if (!attemptId) {
              const { data: inserted } = await supabase
                .from("ai_quiz_attempts")
                .insert({ user_id: user.id, quiz_id: q.id })
                .select("id")
                .single();
              attemptId = inserted?.id;
            }
            setActiveQuizId(q.id);
            setActiveAttemptId(attemptId ?? null);
            setView("runner");
          }}
          onOpenResults={(q, attemptId) => {
            setActiveQuizId(q.id);
            setActiveAttemptId(attemptId);
            setView("results");
          }}
          onChange={() => qc.invalidateQueries({ queryKey: ["aiq-quizzes"] })}
          onFoldersChange={() => qc.invalidateQueries({ queryKey: ["aiq-folders"] })}
        />
      )}
      {view === "create" && (
        <CreateView
          folders={folders as any[]}
          onCancel={() => setView("library")}
          onCreated={(quizId) => {
            qc.invalidateQueries({ queryKey: ["aiq-quizzes"] });
            setActiveQuizId(quizId);
            setView("library");
          }}
        />
      )}
      {view === "runner" && activeQuiz && activeAttemptId && (
        <RunnerView
          quiz={activeQuiz}
          attemptId={activeAttemptId}
          onExit={() => setView("library")}
          onFinish={() => setView("results")}
        />
      )}
      {view === "results" && activeQuiz && activeAttemptId && (
        <ResultsView
          quiz={activeQuiz}
          attemptId={activeAttemptId}
          onBack={() => setView("library")}
        />
      )}
      <RamanRecommends
        items={[
          { key: "notes", icon: "📝", label: "Generate notes", sub: "Turn any topic into structured notes", to: "/ai/notes" },
          { key: "flash", icon: "🗂", label: "Create flashcards", sub: "Spaced-repetition ready", to: "/ai/flashcards-studio" },
          { key: "mind", icon: "🗺", label: "Build a mind map", sub: "Visualize connections", to: "/ai/mind-maps" },
          { key: "tutor", icon: "💬", label: "Ask Raman", sub: "Deepen understanding", to: "/ai/nova" },
        ]}
      />
    </AppShell>

  );
}

// ---------------- LIBRARY ----------------
function LibraryView({
  quizzes, folders, onCreate, onOpenResume, onChange, onFoldersChange,
}: {
  quizzes: QuizRow[];
  folders: any[];
  onCreate: () => void;
  onOpenResume: (q: QuizRow) => void;
  onOpenResults: (q: QuizRow, attemptId: string) => void;
  onChange: () => void;
  onFoldersChange: () => void;
}) {
  const [search, setSearch] = useState("");
  const [folderId, setFolderId] = useState<string | "all" | "pinned">("all");
  const [newFolder, setNewFolder] = useState("");

  const filtered = quizzes.filter((q) => {
    if (folderId === "pinned" && !q.pinned) return false;
    if (folderId !== "all" && folderId !== "pinned" && q.folder_id !== folderId) return false;
    if (search && !q.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  async function rename(q: QuizRow) {
    const t = prompt("Rename quiz", q.title);
    if (!t) return;
    await supabase.from("ai_generated_quizzes").update({ title: t }).eq("id", q.id);
    onChange();
  }
  async function del(q: QuizRow) {
    if (!confirm(`Delete "${q.title}"?`)) return;
    await supabase.from("ai_generated_quizzes").delete().eq("id", q.id);
    onChange();
    toast.success("Quiz deleted");
  }
  async function pin(q: QuizRow) {
    await supabase.from("ai_generated_quizzes").update({ pinned: !q.pinned }).eq("id", q.id);
    onChange();
  }
  async function moveTo(q: QuizRow, fid: string | null) {
    await supabase.from("ai_generated_quizzes").update({ folder_id: fid }).eq("id", q.id);
    onChange();
  }
  async function addFolder() {
    if (!newFolder.trim()) return;
    await supabase.from("ai_quiz_folders").insert({ user_id: (await supabase.auth.getUser()).data.user!.id, name: newFolder.trim() });
    setNewFolder("");
    onFoldersChange();
  }

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="size-12 rounded-2xl bg-gradient-to-br from-brand to-purple-500 text-white grid place-items-center shadow-brand">
            <Wand2 className="size-6" />
          </div>
          <div>
            <h1 className="font-heading text-3xl font-bold">AI Quiz Studio</h1>
            <p className="text-muted-foreground text-sm">Generate personalised quizzes from any topic or material.</p>
          </div>
        </div>
        <button onClick={onCreate} className="px-5 py-3 rounded-2xl bg-brand text-brand-foreground font-bold flex items-center gap-2 hover:scale-[1.02] transition shadow-brand">
          <Sparkles className="size-4" /> New Quiz
        </button>
      </header>

      <div className="grid lg:grid-cols-[260px_1fr] gap-6">
        <aside className="space-y-4">
          <div className="bg-card border border-border rounded-2xl p-3 space-y-1">
            <FolderBtn active={folderId === "all"} label="All quizzes" count={quizzes.length} onClick={() => setFolderId("all")} icon={ListChecks} />
            <FolderBtn active={folderId === "pinned"} label="Pinned" count={quizzes.filter((q) => q.pinned).length} onClick={() => setFolderId("pinned")} icon={Pin} />
            <div className="h-px bg-border my-2" />
            {folders.map((f) => (
              <FolderBtn key={f.id} active={folderId === f.id} label={f.name} count={quizzes.filter((q) => q.folder_id === f.id).length} onClick={() => setFolderId(f.id)} icon={Folder} />
            ))}
            <div className="flex gap-1 mt-2">
              <input value={newFolder} onChange={(e) => setNewFolder(e.target.value)} placeholder="New folder" className="flex-1 px-2 py-1.5 text-xs border border-border rounded-lg bg-surface focus:outline-none focus:border-brand" />
              <button onClick={addFolder} className="p-1.5 bg-brand-soft text-brand rounded-lg"><FolderPlus className="size-3.5" /></button>
            </div>
          </div>

          <GamificationCard />
        </aside>

        <section>
          <div className="relative mb-4">
            <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search quizzes…" className="w-full pl-10 pr-4 py-3 bg-card border border-border rounded-2xl text-sm focus:outline-none focus:border-brand" />
          </div>

          {filtered.length === 0 ? (
            <div className="bg-card border border-border rounded-3xl p-16 text-center">
              <div className="mx-auto size-16 rounded-3xl bg-brand-soft text-brand grid place-items-center mb-4">
                <Wand2 className="size-7" />
              </div>
              <h2 className="font-heading text-xl font-bold mb-1">No quizzes yet</h2>
              <p className="text-muted-foreground text-sm mb-4">Generate your first AI quiz in seconds.</p>
              <button onClick={onCreate} className="px-5 py-2.5 bg-brand text-brand-foreground rounded-full font-semibold">Create quiz</button>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {filtered.map((q) => (
                <article key={q.id} className="bg-card border border-border rounded-3xl p-5 hover:border-brand transition group flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-heading font-bold text-lg line-clamp-2">{q.title}</h3>
                    <button onClick={() => pin(q)} className="text-muted-foreground hover:text-brand shrink-0">
                      {q.pinned ? <Pin className="size-4 fill-brand text-brand" /> : <PinOff className="size-4" />}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[10px] font-bold uppercase tracking-wider">
                    <span className="px-2 py-0.5 bg-brand-soft text-brand rounded-full">{q.questions.length} Qs</span>
                    <span className="px-2 py-0.5 bg-muted text-muted-foreground rounded-full">{q.settings?.difficulty ?? "mixed"}</span>
                    {q.settings?.subject && <span className="px-2 py-0.5 bg-muted text-muted-foreground rounded-full">{q.settings.subject}</span>}
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-2">{q.source_content || "Generated quiz"}</p>
                  <div className="flex items-center gap-2 mt-auto pt-2 border-t border-border">
                    <button onClick={() => onOpenResume(q)} className="flex-1 px-3 py-2 bg-brand text-brand-foreground rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5">
                      <Play className="size-3.5" /> Start
                    </button>
                    <select value={q.folder_id ?? ""} onChange={(e) => moveTo(q, e.target.value || null)} className="text-xs px-2 py-2 bg-surface border border-border rounded-xl">
                      <option value="">No folder</option>
                      {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                    </select>
                    <button onClick={() => rename(q)} className="p-2 hover:bg-muted rounded-xl text-muted-foreground"><Pencil className="size-3.5" /></button>
                    <button onClick={() => del(q)} className="p-2 hover:bg-destructive/10 text-destructive rounded-xl"><Trash2 className="size-3.5" /></button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function FolderBtn({ active, label, count, onClick, icon: Icon }: any) {
  return (
    <button onClick={onClick} className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm transition ${active ? "bg-brand text-brand-foreground font-semibold" : "hover:bg-muted text-muted-foreground"}`}>
      <Icon className="size-4" />
      <span className="flex-1 text-left truncate">{label}</span>
      <span className="text-[10px] opacity-70">{count}</span>
    </button>
  );
}

function GamificationCard() {
  // Placeholder gamification — not connected to real XP yet
  return (
    <div className="bg-gradient-to-br from-brand to-purple-500 text-white rounded-3xl p-5 space-y-3">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest opacity-90">
        <Trophy className="size-3.5" /> Quiz Stats
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Stat icon={Award} label="XP" value="—" />
        <Stat icon={Flame} label="Streak" value="—" />
        <Stat icon={Check} label="Accuracy" value="—" />
        <Stat icon={BarChart3} label="Weekly" value="—" />
      </div>
      <p className="text-[10px] opacity-80">Stats activate once AI grading is connected.</p>
    </div>
  );
}
function Stat({ icon: Icon, label, value }: any) {
  return (
    <div className="bg-white/15 backdrop-blur rounded-xl p-2.5">
      <Icon className="size-3.5 mb-1 opacity-80" />
      <div className="font-bold">{value}</div>
      <div className="text-[9px] uppercase tracking-wider opacity-80">{label}</div>
    </div>
  );
}

// ---------------- CREATE ----------------
function CreateView({ folders, onCancel, onCreated }: { folders: any[]; onCancel: () => void; onCreated: (id: string) => void }) {
  const { user } = useAuth();
  const [settings, setSettings] = useState<QuizSettings>({
    source_type: "topic",
    topic: "",
    text: "",
    types: ["mcq"],
    difficulty: "medium",
    count: 10,
    time_limit_minutes: 15,
    subject: "",
    grade: "",
    language: "English",
    randomize_questions: true,
    randomize_options: true,
  });
  const [files, setFiles] = useState<{ name: string; size: number; progress: number; path?: string; type: string }[]>([]);
  const [folderId, setFolderId] = useState<string>("");
  const [noteId, setNoteId] = useState<string>("");
  const fileRef = useRef<HTMLInputElement>(null);

  const { data: notes = [] } = useQuery({
    queryKey: ["aiq-notes-options", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("ai_notes").select("id, title").order("updated_at", { ascending: false }).limit(50);
      return data ?? [];
    },
  });

  async function handleFiles(list: FileList | null) {
    if (!list || !user) return;
    for (const file of Array.from(list)) {
      const idx = files.length;
      setFiles((f) => [...f, { name: file.name, size: file.size, progress: 0, type: file.type }]);
      const path = `${user.id}/quiz/${Date.now()}-${file.name}`;
      // simulated progress
      const tick = setInterval(() => {
        setFiles((f) => f.map((x, i) => (i === idx && x.progress < 90 ? { ...x, progress: x.progress + 15 } : x)));
      }, 120);
      const { error } = await supabase.storage.from("tutor-uploads").upload(path, file, { upsert: false });
      clearInterval(tick);
      if (error) {
        setFiles((f) => f.filter((_, i) => i !== idx));
        toast.error("Upload failed: " + error.message);
      } else {
        setFiles((f) => f.map((x, i) => (i === idx ? { ...x, progress: 100, path } : x)));
      }
    }
  }

  function toggleType(t: QType) {
    setSettings((s) => ({ ...s, types: s.types.includes(t) ? s.types.filter((x) => x !== t) : [...s.types, t] }));
  }

  const generate = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Not signed in");
      const title =
        settings.source_type === "topic" ? settings.topic || "Untitled quiz"
        : settings.source_type === "text" ? (settings.text || "").slice(0, 60) || "Untitled quiz"
        : settings.source_type === "notes" ? (notes.find((n: any) => n.id === noteId)?.title || "From notes")
        : files[0]?.name || "From upload";

      const sourceText =
        settings.source_type === "topic" ? settings.topic || ""
        : settings.source_type === "text" ? settings.text || ""
        : settings.source_type === "notes" ? `Use notes: ${notes.find((n: any) => n.id === noteId)?.title ?? ""}`
        : `From uploaded files`;

      const attachments = files.filter((f) => f.path).map((f) => ({
        bucket: "tutor-uploads", path: f.path!, name: f.name, mimeType: f.type || "application/octet-stream",
      }));

      const { generateQuiz } = await import("@/lib/ai.functions");
      const res: any = await generateQuiz({ data: {
        topic: title,
        prompt: `${sourceText}\nSubject: ${settings.subject ?? ""}\nGrade: ${settings.grade ?? ""}\nRequested types: ${settings.types.join(", ")}`,
        count: settings.count,
        difficulty: settings.difficulty,
        type: settings.types[0] ?? "mcq",
        attachments: attachments.length ? attachments : undefined,
      } });

      const aiQs = Array.isArray(res?.questions) ? res.questions : [];
      const questions: QuizQuestion[] = aiQs.map((q: any, i: number) => {
        const type: QType = (settings.types[i % settings.types.length] ?? "mcq") as QType;
        const opts: string[] = Array.isArray(q.options) ? q.options.map(String) : ["Option A", "Option B", "Option C", "Option D"];
        const base: QuizQuestion = {
          id: crypto.randomUUID(),
          type,
          prompt: String(q.stem ?? `Question ${i + 1}`),
          explanation: String(q.explanation ?? ""),
          steps: [],
          concept: settings.subject || title,
          revision: "",
          topic: title,
          difficulty: (q.difficulty ?? (settings.difficulty === "mixed" ? "medium" : settings.difficulty)) as any,
          answer: "",
        };
        if (type === "mcq") { base.options = opts; base.answer = Number.isInteger(q.correctIndex) ? q.correctIndex : 0; }
        else if (type === "true_false") { base.options = ["True", "False"]; base.answer = (q.correctIndex ?? 0) === 0 ? 0 : 1; }
        else if (type === "fill_blank") { base.answer = opts[q.correctIndex ?? 0] ?? ""; }
        else { base.answer = opts[q.correctIndex ?? 0] ?? ""; }
        return base;
      });

      if (settings.randomize_questions) questions.sort(() => Math.random() - 0.5);

      const { data, error } = await supabase
        .from("ai_generated_quizzes")
        .insert({
          user_id: user.id,
          folder_id: folderId || null,
          title: res?.title ?? title,
          source_type: settings.source_type,
          source_content:
            settings.source_type === "topic" ? settings.topic
            : settings.source_type === "text" ? settings.text
            : settings.source_type === "notes" ? noteId
            : files.map((f) => f.name).join(", "),
          attachments: files.filter((f) => f.path).map((f) => ({ name: f.name, path: f.path, type: f.type })) as any,
          settings: { ...settings, note_id: noteId || undefined } as any,
          questions: questions as any,
          status: "ready",
        })
        .select("id")
        .single();
      if (error) throw error;
      return data.id as string;
    },
    onSuccess: (id) => {
      toast.success("✅ Quiz generated");
      onCreated(id);
    },
    onError: (e: any) => {
      const fe = friendlyError(e?.code, e?.message);
      toast.error(fe.title, { description: fe.body });
    },
  });


  const canSubmit =
    settings.types.length > 0 &&
    (
      (settings.source_type === "topic" && !!settings.topic?.trim()) ||
      (settings.source_type === "text" && !!settings.text?.trim()) ||
      (settings.source_type === "notes" && !!noteId) ||
      (settings.source_type === "file" && files.some((f) => f.path))
    );

  return (
    <div className="space-y-6">
      <header className="flex items-center gap-3">
        <button onClick={onCancel} className="p-2 hover:bg-muted rounded-xl"><ArrowLeft className="size-4" /></button>
        <div>
          <h1 className="font-heading text-3xl font-bold">Create a quiz</h1>
          <p className="text-muted-foreground text-sm">Customise every detail. AI generation is ready to wire in.</p>
        </div>
      </header>

      <div className="grid lg:grid-cols-[1fr_360px] gap-6">
        <div className="space-y-6">
          {/* Source */}
          <Panel title="1. Source material" icon={BookOpen}>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
              {(["topic", "text", "notes", "file"] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setSettings((x) => ({ ...x, source_type: s }))}
                  className={`px-3 py-2.5 rounded-xl text-sm font-semibold border transition ${settings.source_type === s ? "bg-brand text-brand-foreground border-brand" : "border-border hover:border-brand/50"}`}
                >
                  {s === "topic" ? "Topic" : s === "text" ? "Text" : s === "notes" ? "AI Notes" : "Upload"}
                </button>
              ))}
            </div>

            {settings.source_type === "topic" && (
              <input value={settings.topic} onChange={(e) => setSettings((s) => ({ ...s, topic: e.target.value }))} placeholder="e.g. Photosynthesis, Newton's Laws…" className="w-full px-4 py-3 bg-surface border border-border rounded-xl text-sm focus:outline-none focus:border-brand" />
            )}
            {settings.source_type === "text" && (
              <textarea value={settings.text} onChange={(e) => setSettings((s) => ({ ...s, text: e.target.value }))} placeholder="Paste study text here…" rows={6} className="w-full px-4 py-3 bg-surface border border-border rounded-xl text-sm focus:outline-none focus:border-brand resize-none" />
            )}
            {settings.source_type === "notes" && (
              <select value={noteId} onChange={(e) => setNoteId(e.target.value)} className="w-full px-4 py-3 bg-surface border border-border rounded-xl text-sm focus:outline-none focus:border-brand">
                <option value="">Select a note…</option>
                {(notes as any[]).map((n) => <option key={n.id} value={n.id}>{n.title}</option>)}
              </select>
            )}
            {settings.source_type === "file" && (
              <div>
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => { e.preventDefault(); handleFiles(e.dataTransfer.files); }}
                  onClick={() => fileRef.current?.click()}
                  className="border-2 border-dashed border-border rounded-2xl p-8 text-center cursor-pointer hover:border-brand hover:bg-brand-soft/30 transition"
                >
                  <Upload className="size-8 text-muted-foreground mx-auto mb-2" />
                  <div className="font-semibold text-sm">Drop files or click to upload</div>
                  <div className="text-xs text-muted-foreground mt-1">PDF, DOCX, PPT, TXT, Images</div>
                </div>
                <input ref={fileRef} type="file" multiple accept=".pdf,.docx,.ppt,.pptx,.txt,image/*" hidden onChange={(e) => handleFiles(e.target.files)} />
                <div className="space-y-2 mt-3">
                  {files.map((f, i) => (
                    <div key={i} className="flex items-center gap-3 p-3 bg-surface border border-border rounded-xl">
                      {f.type.startsWith("image") ? <ImageIcon className="size-4 text-brand" /> : <FileText className="size-4 text-brand" />}
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold truncate">{f.name}</div>
                        <div className="mt-1 h-1 bg-muted rounded-full overflow-hidden">
                          <div className="h-full bg-brand transition-all" style={{ width: `${f.progress}%` }} />
                        </div>
                      </div>
                      <button onClick={() => setFiles((x) => x.filter((_, j) => j !== i))} className="text-muted-foreground hover:text-destructive"><X className="size-4" /></button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Panel>

          {/* Types */}
          <Panel title="2. Question types" icon={ListChecks}>
            <div className="grid sm:grid-cols-2 gap-2">
              {QUESTION_TYPES.map((t) => {
                const on = settings.types.includes(t.value);
                return (
                  <button key={t.value} onClick={() => toggleType(t.value)} className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium border transition ${on ? "bg-brand-soft border-brand text-brand" : "border-border hover:border-brand/50"}`}>
                    <span className={`size-4 rounded grid place-items-center border ${on ? "bg-brand border-brand text-brand-foreground" : "border-muted-foreground/40"}`}>{on && <Check className="size-3" />}</span>
                    {t.label}
                  </button>
                );
              })}
            </div>
          </Panel>

          {/* Settings */}
          <Panel title="3. Settings" icon={Sparkles}>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Difficulty">
                <select value={settings.difficulty} onChange={(e) => setSettings((s) => ({ ...s, difficulty: e.target.value as any }))} className="w-full px-3 py-2.5 bg-surface border border-border rounded-xl text-sm focus:outline-none focus:border-brand">
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                  <option value="mixed">Mixed</option>
                </select>
              </Field>
              <Field label={`Questions: ${settings.count}`}>
                <input type="range" min={5} max={100} value={settings.count} onChange={(e) => setSettings((s) => ({ ...s, count: Number(e.target.value) }))} className="w-full accent-brand" />
              </Field>
              <Field label="Time limit (minutes)">
                <input type="number" min={1} max={300} value={settings.time_limit_minutes} onChange={(e) => setSettings((s) => ({ ...s, time_limit_minutes: Number(e.target.value) }))} className="w-full px-3 py-2.5 bg-surface border border-border rounded-xl text-sm focus:outline-none focus:border-brand" />
              </Field>
              <Field label="Subject">
                <input value={settings.subject} onChange={(e) => setSettings((s) => ({ ...s, subject: e.target.value }))} placeholder="e.g. Physics" className="w-full px-3 py-2.5 bg-surface border border-border rounded-xl text-sm focus:outline-none focus:border-brand" />
              </Field>
              <Field label="Grade / Class">
                <input value={settings.grade} onChange={(e) => setSettings((s) => ({ ...s, grade: e.target.value }))} placeholder="e.g. Class 10" className="w-full px-3 py-2.5 bg-surface border border-border rounded-xl text-sm focus:outline-none focus:border-brand" />
              </Field>
              <Field label="Language">
                <select value={settings.language} onChange={(e) => setSettings((s) => ({ ...s, language: e.target.value }))} className="w-full px-3 py-2.5 bg-surface border border-border rounded-xl text-sm focus:outline-none focus:border-brand">
                  {["English", "Hindi", "Marathi", "Tamil", "Telugu", "Bengali", "Gujarati"].map((l) => <option key={l}>{l}</option>)}
                </select>
              </Field>
            </div>
            <div className="flex flex-wrap gap-4 mt-4">
              <Toggle label="Randomize questions" checked={settings.randomize_questions} onChange={(v: boolean) => setSettings((s) => ({ ...s, randomize_questions: v }))} />
              <Toggle label="Randomize options" checked={settings.randomize_options} onChange={(v: boolean) => setSettings((s) => ({ ...s, randomize_options: v }))} />
            </div>
          </Panel>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 self-start">
          <div className="bg-card border border-border rounded-3xl p-5 space-y-4">
            <h3 className="font-heading font-bold">Save to</h3>
            <select value={folderId} onChange={(e) => setFolderId(e.target.value)} className="w-full px-3 py-2.5 bg-surface border border-border rounded-xl text-sm">
              <option value="">No folder</option>
              {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
            <button
              onClick={() => generate.mutate()}
              disabled={!canSubmit || generate.isPending}
              className="w-full py-3.5 rounded-2xl bg-brand text-brand-foreground font-bold flex items-center justify-center gap-2 hover:scale-[1.01] transition disabled:opacity-50 disabled:cursor-not-allowed shadow-brand"
            >
              {generate.isPending ? <Loader2 className="size-4 animate-spin" /> : <Wand2 className="size-4" />}
              Generate Quiz
            </button>
            <p className="text-[11px] text-muted-foreground text-center flex items-start gap-1.5">
              <AlertCircle className="size-3 mt-0.5 shrink-0" />
              Placeholder content until OpenAI is connected. All settings are saved.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Panel({ title, icon: Icon, children }: any) {
  return (
    <div className="bg-card border border-border rounded-3xl p-6">
      <h2 className="font-heading font-bold mb-4 flex items-center gap-2"><Icon className="size-4 text-brand" /> {title}</h2>
      {children}
    </div>
  );
}
function Field({ label, children }: any) {
  return (
    <label className="block">
      <span className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">{label}</span>
      <div className="mt-1.5">{children}</div>
    </label>
  );
}
function Toggle({ label, checked, onChange }: any) {
  return (
    <label className="flex items-center gap-2 text-sm cursor-pointer">
      <button type="button" onClick={() => onChange(!checked)} className={`w-10 h-6 rounded-full p-0.5 transition ${checked ? "bg-brand" : "bg-muted"}`}>
        <span className={`block size-5 rounded-full bg-white transition-transform ${checked ? "translate-x-4" : ""}`} />
      </button>
      {label}
    </label>
  );
}

// ---------------- PLACEHOLDER GENERATOR ----------------
function generatePlaceholderQuestions(s: QuizSettings, title: string): QuizQuestion[] {
  const out: QuizQuestion[] = [];
  const types = s.types.length ? s.types : ["mcq"];
  const difficulties = s.difficulty === "mixed" ? ["easy", "medium", "hard"] : [s.difficulty];
  for (let i = 0; i < s.count; i++) {
    const type = types[i % types.length] as QType;
    const diff = difficulties[i % difficulties.length] as any;
    const base: QuizQuestion = {
      id: crypto.randomUUID(),
      type,
      prompt: `Sample ${type.replace("_", " ")} question ${i + 1} about ${title}.`,
      explanation: `This will be a detailed AI-generated explanation for question ${i + 1}.`,
      steps: ["Step 1: Understand the question.", "Step 2: Recall the concept.", "Step 3: Apply and verify."],
      concept: s.subject || title,
      revision: `Review the chapter on ${title}.`,
      topic: title,
      difficulty: diff,
      answer: "",
    };
    if (type === "mcq") {
      base.options = ["Option A", "Option B", "Option C", "Option D"];
      base.answer = 0;
    } else if (type === "true_false") {
      base.options = ["True", "False"];
      base.answer = 0;
    } else if (type === "fill_blank") {
      base.prompt = `The capital concept of ${title} is ____.`;
      base.answer = "answer";
    } else if (type === "match") {
      base.pairs = [
        { left: "Term A", right: "Definition A" },
        { left: "Term B", right: "Definition B" },
        { left: "Term C", right: "Definition C" },
      ];
      base.answer = ["A", "B", "C"];
    } else if (type === "numerical") {
      base.prompt = `Numerical: Calculate the value related to ${title} (sample).`;
      base.answer = "42";
    } else {
      base.answer = "Sample expected answer text.";
    }
    out.push(base);
  }
  if (s.randomize_questions) out.sort(() => Math.random() - 0.5);
  if (s.randomize_options) {
    for (const q of out) if (q.options && q.type === "mcq") {
      const correct = q.options[q.answer as number];
      q.options = [...q.options].sort(() => Math.random() - 0.5);
      q.answer = q.options.indexOf(correct);
    }
  }
  return out;
}

// ---------------- RUNNER ----------------
function RunnerView({ quiz, attemptId, onExit, onFinish }: { quiz: QuizRow; attemptId: string; onExit: () => void; onFinish: () => void }) {
  const totalSeconds = (quiz.settings?.time_limit_minutes ?? 15) * 60;
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [flagged, setFlagged] = useState<string[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  const q = quiz.questions[idx];

  // Load existing attempt
  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("ai_quiz_attempts").select("*").eq("id", attemptId).maybeSingle();
      if (data) {
        setAnswers((data.answers as any) ?? {});
        setFlagged((data.flagged as any) ?? []);
        setIdx(data.current_index ?? 0);
        setElapsed(data.time_taken_seconds ?? 0);
      }
    })();
  }, [attemptId]);

  // Timer
  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [paused]);

  // Autosave
  useEffect(() => {
    const t = setTimeout(() => {
      supabase.from("ai_quiz_attempts").update({
        answers, flagged, current_index: idx, time_taken_seconds: elapsed,
      }).eq("id", attemptId);
    }, 600);
    return () => clearTimeout(t);
  }, [answers, flagged, idx, elapsed, attemptId]);

  const remaining = Math.max(0, totalSeconds - elapsed);
  useEffect(() => { if (remaining === 0) submit(); /* eslint-disable-next-line */ }, [remaining]);

  function toggleFlag(qid: string) {
    setFlagged((f) => f.includes(qid) ? f.filter((x) => x !== qid) : [...f, qid]);
  }
  async function submit() {
    let correct = 0;
    for (const qq of quiz.questions) {
      const a = answers[qq.id];
      if (a == null) continue;
      const ans = qq.answer;
      const ok = qq.type === "mcq" || qq.type === "true_false"
        ? Number(a) === Number(ans)
        : String(a).trim().toLowerCase() === String(ans).trim().toLowerCase();
      if (ok) correct++;
    }
    const total = quiz.questions.length;
    const accuracy = total ? (correct / total) * 100 : 0;
    await supabase.from("ai_quiz_attempts").update({
      answers, flagged, current_index: idx,
      time_taken_seconds: elapsed,
      correct_count: correct, total_count: total,
      score: correct, accuracy,
      status: "completed", completed_at: new Date().toISOString(),
    }).eq("id", attemptId);
    onFinish();
  }

  async function goFullscreen() {
    try {
      if (!document.fullscreenElement) { await document.documentElement.requestFullscreen(); setFullscreen(true); }
      else { await document.exitFullscreen(); setFullscreen(false); }
    } catch {}
  }

  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");
  const progress = ((idx + 1) / quiz.questions.length) * 100;

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between gap-3 bg-card border border-border rounded-2xl p-3">
        <button onClick={onExit} className="p-2 hover:bg-muted rounded-xl text-muted-foreground"><ArrowLeft className="size-4" /></button>
        <div className="flex-1 min-w-0">
          <div className="font-heading font-bold text-sm truncate">{quiz.title}</div>
          <div className="h-1.5 bg-muted rounded-full mt-1.5 overflow-hidden">
            <div className="h-full bg-gradient-to-r from-brand to-purple-500 transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
        <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full font-mono font-bold text-sm ${remaining < 60 ? "bg-destructive/15 text-destructive" : "bg-brand-soft text-brand"}`}>
          <TimerIcon className="size-3.5" /> {mm}:{ss}
        </div>
        <button onClick={() => setPaused((p) => !p)} className="p-2 hover:bg-muted rounded-xl">{paused ? <Play className="size-4" /> : <Pause className="size-4" />}</button>
        <button onClick={goFullscreen} className="p-2 hover:bg-muted rounded-xl hidden sm:block">{fullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}</button>
      </header>

      <div className="grid lg:grid-cols-[1fr_220px] gap-4">
        <div className="bg-card border border-border rounded-3xl p-6 sm:p-8 min-h-[400px] flex flex-col">
          {paused ? (
            <div className="flex-1 grid place-items-center text-center">
              <div>
                <Pause className="size-12 text-brand mx-auto mb-3" />
                <h2 className="font-heading text-2xl font-bold mb-2">Paused</h2>
                <p className="text-muted-foreground text-sm mb-4">Take a breather. Your progress is saved.</p>
                <button onClick={() => setPaused(false)} className="px-5 py-2.5 bg-brand text-brand-foreground rounded-full font-semibold">Resume</button>
              </div>
            </div>
          ) : q ? (
            <>
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Question {idx + 1} of {quiz.questions.length}</div>
                <button onClick={() => toggleFlag(q.id)} className={`flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full ${flagged.includes(q.id) ? "bg-warning/15 text-warning" : "bg-muted text-muted-foreground hover:text-warning"}`}>
                  <Flag className="size-3" /> {flagged.includes(q.id) ? "Flagged" : "Flag"}
                </button>
              </div>
              <h2 className="font-heading text-xl sm:text-2xl font-bold mb-6 leading-snug">{q.prompt}</h2>
              <QuestionInput q={q} value={answers[q.id]} onChange={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))} />
              <div className="mt-auto pt-6 flex items-center justify-between gap-2">
                <button onClick={() => setIdx((i) => Math.max(0, i - 1))} disabled={idx === 0} className="px-4 py-2.5 rounded-xl border border-border font-semibold flex items-center gap-1.5 hover:bg-muted disabled:opacity-40">
                  <ChevronLeft className="size-4" /> Previous
                </button>
                {idx === quiz.questions.length - 1 ? (
                  <button onClick={submit} className="px-5 py-2.5 rounded-xl bg-brand text-brand-foreground font-bold flex items-center gap-1.5 shadow-brand">
                    Submit <Check className="size-4" />
                  </button>
                ) : (
                  <button onClick={() => setIdx((i) => Math.min(quiz.questions.length - 1, i + 1))} className="px-4 py-2.5 rounded-xl bg-brand text-brand-foreground font-semibold flex items-center gap-1.5">
                    Next <ChevronRight className="size-4" />
                  </button>
                )}
              </div>
            </>
          ) : <div className="text-muted-foreground">No questions.</div>}
        </div>

        <aside className="bg-card border border-border rounded-3xl p-4">
          <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">Question palette</div>
          <div className="grid grid-cols-5 lg:grid-cols-4 gap-1.5">
            {quiz.questions.map((qq, i) => {
              const answered = answers[qq.id] != null && answers[qq.id] !== "";
              const isFlagged = flagged.includes(qq.id);
              const active = i === idx;
              return (
                <button key={qq.id} onClick={() => setIdx(i)} className={`relative aspect-square rounded-lg text-xs font-bold transition ${active ? "ring-2 ring-brand" : ""} ${answered ? "bg-brand text-brand-foreground" : "bg-muted text-muted-foreground hover:bg-muted/70"}`}>
                  {i + 1}
                  {isFlagged && <Flag className="size-2.5 absolute top-0.5 right-0.5 text-warning fill-warning" />}
                </button>
              );
            })}
          </div>
          <button onClick={submit} className="w-full mt-4 py-2.5 rounded-xl border-2 border-brand text-brand font-bold text-sm hover:bg-brand hover:text-brand-foreground transition">
            Submit Quiz
          </button>
        </aside>
      </div>
    </div>
  );
}

function QuestionInput({ q, value, onChange }: { q: QuizQuestion; value: any; onChange: (v: any) => void }) {
  if (q.type === "mcq" || q.type === "true_false") {
    return (
      <div className="space-y-2">
        {(q.options ?? []).map((opt, i) => (
          <button key={i} onClick={() => onChange(i)} className={`w-full text-left px-4 py-3 rounded-xl border-2 text-sm font-medium transition ${value === i ? "border-brand bg-brand-soft" : "border-border hover:border-brand/50"}`}>
            <span className="inline-grid place-items-center size-6 rounded-full bg-muted text-xs font-bold mr-3">{String.fromCharCode(65 + i)}</span>
            {opt}
          </button>
        ))}
      </div>
    );
  }
  if (q.type === "fill_blank" || q.type === "numerical" || q.type === "short") {
    return <input value={value ?? ""} onChange={(e) => onChange(e.target.value)} placeholder="Type your answer…" className="w-full px-4 py-3 bg-surface border-2 border-border rounded-xl focus:outline-none focus:border-brand" />;
  }
  if (q.type === "long") {
    return <textarea value={value ?? ""} onChange={(e) => onChange(e.target.value)} rows={6} placeholder="Write your detailed answer…" className="w-full px-4 py-3 bg-surface border-2 border-border rounded-xl focus:outline-none focus:border-brand resize-none" />;
  }
  if (q.type === "match") {
    const pairs = q.pairs ?? [];
    const rights = pairs.map((p) => p.right);
    const cur = (value as string[]) ?? Array(pairs.length).fill("");
    return (
      <div className="space-y-2">
        {pairs.map((p, i) => (
          <div key={i} className="flex items-center gap-3">
            <div className="flex-1 px-4 py-2.5 bg-surface border border-border rounded-xl text-sm">{p.left}</div>
            <select value={cur[i] ?? ""} onChange={(e) => { const n = [...cur]; n[i] = e.target.value; onChange(n); }} className="flex-1 px-3 py-2.5 bg-surface border border-border rounded-xl text-sm">
              <option value="">Choose…</option>
              {rights.map((r, j) => <option key={j} value={r}>{r}</option>)}
            </select>
          </div>
        ))}
      </div>
    );
  }
  return null;
}

// ---------------- RESULTS ----------------
function ResultsView({ quiz, attemptId, onBack }: { quiz: QuizRow; attemptId: string; onBack: () => void }) {
  const { data: attempt } = useQuery({
    queryKey: ["aiq-attempt", attemptId],
    queryFn: async () => {
      const { data } = await supabase.from("ai_quiz_attempts").select("*").eq("id", attemptId).maybeSingle();
      return data;
    },
  });

  const analytics = useMemo(() => {
    if (!attempt) return null;
    const ans = (attempt.answers as any) ?? {};
    const byTopic: Record<string, { correct: number; total: number }> = {};
    const byDiff: Record<string, { correct: number; total: number }> = {};
    let correct = 0, wrong = 0, skipped = 0;
    for (const qq of quiz.questions) {
      const a = ans[qq.id];
      const topic = qq.topic ?? "General";
      const diff = qq.difficulty ?? "medium";
      byTopic[topic] ??= { correct: 0, total: 0 };
      byDiff[diff] ??= { correct: 0, total: 0 };
      byTopic[topic].total++; byDiff[diff].total++;
      if (a == null || a === "") { skipped++; continue; }
      const ok = qq.type === "mcq" || qq.type === "true_false"
        ? Number(a) === Number(qq.answer)
        : String(a).trim().toLowerCase() === String(qq.answer).trim().toLowerCase();
      if (ok) { correct++; byTopic[topic].correct++; byDiff[diff].correct++; }
      else wrong++;
    }
    const total = quiz.questions.length;
    return { correct, wrong, skipped, total, percentage: total ? (correct / total) * 100 : 0, byTopic, byDiff };
  }, [attempt, quiz]);

  function exportResultsPdf() {
    const doc = new jsPDF();
    doc.setFontSize(18); doc.text(`Results: ${quiz.title}`, 14, 18);
    doc.setFontSize(11);
    let y = 30;
    if (analytics) {
      const lines = [
        `Score: ${analytics.correct} / ${analytics.total}`,
        `Percentage: ${analytics.percentage.toFixed(1)}%`,
        `Correct: ${analytics.correct}`,
        `Wrong: ${analytics.wrong}`,
        `Skipped: ${analytics.skipped}`,
        `Time taken: ${formatTime(attempt?.time_taken_seconds ?? 0)}`,
      ];
      lines.forEach((l) => { doc.text(l, 14, y); y += 7; });
    }
    doc.save(`${quiz.title}-results.pdf`);
  }
  function exportQuizPdf() {
    const doc = new jsPDF();
    doc.setFontSize(16); doc.text(quiz.title, 14, 16);
    doc.setFontSize(11);
    let y = 28;
    quiz.questions.forEach((q, i) => {
      const lines = doc.splitTextToSize(`Q${i + 1}. ${q.prompt}`, 180);
      lines.forEach((l: string) => { if (y > 280) { doc.addPage(); y = 16; } doc.text(l, 14, y); y += 6; });
      if (q.options) q.options.forEach((o, j) => { if (y > 280) { doc.addPage(); y = 16; } doc.text(`  ${String.fromCharCode(65 + j)}. ${o}`, 18, y); y += 6; });
      y += 4;
    });
    doc.save(`${quiz.title}.pdf`);
  }

  if (!attempt || !analytics) return <div className="text-muted-foreground">Loading…</div>;

  const ans = (attempt.answers as any) ?? {};
  const weakTopics = Object.entries(analytics.byTopic).filter(([_, v]) => v.correct / Math.max(1, v.total) < 0.6).map(([k]) => k);
  const strongTopics = Object.entries(analytics.byTopic).filter(([_, v]) => v.correct / Math.max(1, v.total) >= 0.8).map(([k]) => k);

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="p-2 hover:bg-muted rounded-xl"><ArrowLeft className="size-4" /></button>
          <div>
            <h1 className="font-heading text-2xl font-bold">{quiz.title}</h1>
            <p className="text-sm text-muted-foreground">Quiz results</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={exportQuizPdf} className="px-3 py-2 bg-surface border border-border rounded-xl text-xs font-semibold flex items-center gap-1.5"><Download className="size-3.5" /> Quiz PDF</button>
          <button onClick={exportResultsPdf} className="px-3 py-2 bg-surface border border-border rounded-xl text-xs font-semibold flex items-center gap-1.5"><Download className="size-3.5" /> Results PDF</button>
          <button onClick={() => window.print()} className="px-3 py-2 bg-surface border border-border rounded-xl text-xs font-semibold flex items-center gap-1.5"><Printer className="size-3.5" /> Print</button>
          <button onClick={() => { navigator.clipboard.writeText(window.location.href); toast.success("Link copied (placeholder)"); }} className="px-3 py-2 bg-surface border border-border rounded-xl text-xs font-semibold flex items-center gap-1.5"><Share2 className="size-3.5" /> Share</button>
        </div>
      </header>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <ScoreCard label="Score" value={`${analytics.correct}/${analytics.total}`} tone="brand" />
        <ScoreCard label="Percentage" value={`${analytics.percentage.toFixed(0)}%`} tone="brand" />
        <ScoreCard label="Accuracy" value={`${analytics.percentage.toFixed(0)}%`} tone="success" />
        <ScoreCard label="Time" value={formatTime(attempt.time_taken_seconds ?? 0)} tone="muted" />
        <ScoreCard label="Correct" value={String(analytics.correct)} tone="success" />
        <ScoreCard label="Wrong" value={String(analytics.wrong)} tone="destructive" />
        <ScoreCard label="Skipped" value={String(analytics.skipped)} tone="muted" />
        <ScoreCard label="XP earned" value="—" tone="brand" subtle="placeholder" />
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <div className="bg-card border border-border rounded-3xl p-5">
          <h3 className="font-heading font-bold mb-3 flex items-center gap-2"><BarChart3 className="size-4 text-brand" /> Performance by topic</h3>
          <div className="space-y-2">
            {Object.entries(analytics.byTopic).map(([k, v]) => (
              <div key={k}>
                <div className="flex justify-between text-xs mb-1"><span className="font-semibold">{k}</span><span className="text-muted-foreground">{v.correct}/{v.total}</span></div>
                <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-brand to-purple-500" style={{ width: `${(v.correct / Math.max(1, v.total)) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-card border border-border rounded-3xl p-5">
          <h3 className="font-heading font-bold mb-3">Difficulty breakdown</h3>
          <div className="space-y-2">
            {Object.entries(analytics.byDiff).map(([k, v]) => (
              <div key={k} className="flex items-center justify-between text-sm">
                <span className="capitalize font-medium">{k}</span>
                <span className="text-muted-foreground">{v.correct} / {v.total} correct</span>
              </div>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <div className="text-[10px] uppercase font-bold text-success tracking-wider mb-1">Strengths</div>
              <div className="text-xs text-muted-foreground">{strongTopics.join(", ") || "—"}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase font-bold text-destructive tracking-wider mb-1">Weak areas</div>
              <div className="text-xs text-muted-foreground">{weakTopics.join(", ") || "—"}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-card border border-border rounded-3xl p-5">
        <h3 className="font-heading font-bold mb-4">Review answers</h3>
        <div className="space-y-3">
          {quiz.questions.map((q, i) => {
            const a = ans[q.id];
            const ok = a != null && (q.type === "mcq" || q.type === "true_false"
              ? Number(a) === Number(q.answer)
              : String(a).trim().toLowerCase() === String(q.answer).trim().toLowerCase());
            const skipped = a == null || a === "";
            return (
              <details key={q.id} className="border border-border rounded-2xl p-4 group" open={!ok && !skipped}>
                <summary className="cursor-pointer flex items-start justify-between gap-3 list-none">
                  <div className="flex items-start gap-2 min-w-0">
                    <span className={`shrink-0 size-6 rounded-full grid place-items-center text-[10px] font-bold ${skipped ? "bg-muted text-muted-foreground" : ok ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive"}`}>
                      {skipped ? "–" : ok ? <Check className="size-3" /> : <X className="size-3" />}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs text-muted-foreground">Q{i + 1} · {q.type.replace("_", " ")}</div>
                      <div className="font-semibold text-sm">{q.prompt}</div>
                    </div>
                  </div>
                </summary>
                <div className="mt-3 pl-8 space-y-2 text-sm">
                  <div><strong className="text-muted-foreground text-xs uppercase tracking-wider">Your answer: </strong>{skipped ? <em>Skipped</em> : formatAnswer(q, a)}</div>
                  <div><strong className="text-success text-xs uppercase tracking-wider">Correct answer: </strong>{formatAnswer(q, q.answer)}</div>
                  <div className="text-muted-foreground"><strong className="text-foreground">Explanation:</strong> {q.explanation}</div>
                  {q.steps && (
                    <div className="text-muted-foreground"><strong className="text-foreground">Steps:</strong>
                      <ol className="list-decimal pl-5 mt-1">{q.steps.map((s, j) => <li key={j}>{s}</li>)}</ol>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 text-xs">
                    {q.concept && <span className="px-2 py-0.5 bg-brand-soft text-brand rounded-full">Concept: {q.concept}</span>}
                    {q.revision && <span className="px-2 py-0.5 bg-muted text-muted-foreground rounded-full">Revise: {q.revision}</span>}
                  </div>
                </div>
              </details>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function ScoreCard({ label, value, tone, subtle }: { label: string; value: string; tone: "brand" | "success" | "destructive" | "muted"; subtle?: string }) {
  const cls = {
    brand: "bg-brand-soft text-brand",
    success: "bg-success/15 text-success",
    destructive: "bg-destructive/15 text-destructive",
    muted: "bg-muted text-foreground",
  }[tone];
  return (
    <div className={`rounded-2xl p-4 ${cls}`}>
      <div className="text-[10px] font-bold uppercase tracking-wider opacity-80">{label}{subtle && ` · ${subtle}`}</div>
      <div className="font-heading text-2xl font-bold mt-1">{value}</div>
    </div>
  );
}

function formatAnswer(q: QuizQuestion, a: any) {
  if (a == null || a === "") return "—";
  if ((q.type === "mcq" || q.type === "true_false") && q.options) return q.options[Number(a)] ?? String(a);
  if (Array.isArray(a)) return a.join(", ");
  return String(a);
}
function formatTime(s: number) {
  const m = Math.floor(s / 60); const sec = s % 60;
  return `${m}m ${sec}s`;
}
