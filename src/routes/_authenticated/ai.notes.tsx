import { createFileRoute, Link } from "@tanstack/react-router";
import {
  memo,
  startTransition,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  FileText,
  FileImage,
  FileType2,
  Upload,
  X,
  Sparkles,
  Copy,
  Download,
  Printer,
  RefreshCw,
  Pin,
  PinOff,
  Trash2,
  Search,
  Plus,
  Folder,
  FolderPlus,
  Save,
  Loader2,
  Pencil,
  FileDown,
  Wand2,
  ChevronRight,
  Menu,
  MoreVertical,
  Star,
  ArrowUpDown,
  Tag as TagIcon,
  Clock,
  Cpu,
  BookOpen,
} from "lucide-react";

import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import { MarkdownView } from "@/components/ai/markdown-view";
import { NotebookPage } from "@/components/ai/notebook-page";
import { NotebookMarkdown } from "@/components/ai/notebook-markdown";
import { NotebookToc } from "@/components/ai/notebook-toc";
import { notesContentBus } from "@/lib/notes-content-bus";
import { ReadingProgress, useScrollProgress } from "@/components/ai/reading-progress";
import { StudyLayer } from "@/components/ai/study-layer";
import { ReadingPreferencesButton, useReadingPrefs } from "@/components/ai/reading-preferences";
import { EmptyState } from "@/components/ai/shared/empty-state";
import { RamanRecommends } from "@/components/ai/shared/raman-recommends";
import { ContinueLearningStrip } from "@/components/ai/shared/continue-learning";
import {
  PageShell,
  PageHeader,
  Section,
  Disclosure,
  ListRow,
  PrimaryAction,
  EmptyState as PrimEmptyState,
} from "@/components/canvas/studio-compat";
// PDF export pipeline (jspdf + html2canvas + MarkdownView) is loaded lazily
// on first use so typing/loading Notes never pays for it.
type PdfExportMod = typeof import("@/lib/pdf-export");
let pdfExportModPromise: Promise<PdfExportMod> | null = null;
function loadPdfExport(): Promise<PdfExportMod> {
  if (!pdfExportModPromise) pdfExportModPromise = import("@/lib/pdf-export");
  return pdfExportModPromise;
}
import { NOTES_MESSAGES, PDF_MESSAGES, friendlyError, pickEncouragement } from "@/lib/ai-microcopy";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { recordLearningEvent } from "@/lib/learning-engine";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useStudioHandoff } from "@/components/ai/shared/use-studio-handoff";
import { useRestoreScroll } from "@/hooks/use-restore-scroll";
import { COPY } from "@/lib/microcopy";

import { FloatingFocusButton } from "@/lib/focus-mode";
export const Route = createFileRoute("/_authenticated/ai/notes")({
  head: () => ({ meta: [{ title: `${COPY.terms.notes} — Anusandhan` }] }),
  component: AINotesPage,
});

type NoteFormat =
  | "short"
  | "detailed"
  | "bullets"
  | "exam"
  | "concepts"
  | "definitions"
  | "formulae"
  | "faq"
  | "dates"
  | "facts";

const FORMATS: { id: NoteFormat; label: string; desc: string }[] = [
  { id: "short", label: "Short Notes", desc: "Concise summary" },
  { id: "detailed", label: "Detailed Notes", desc: "In-depth explanation" },
  { id: "bullets", label: "Bullet Summary", desc: "Quick scannable points" },
  { id: "exam", label: "Exam Revision", desc: "Last-mile recap" },
  { id: "concepts", label: "Key Concepts", desc: "Core ideas only" },
  { id: "definitions", label: "Definitions", desc: "Important terms" },
  { id: "formulae", label: "Formulae", desc: "Equations & rules" },
  { id: "faq", label: "FAQs", desc: "Likely questions" },
  { id: "dates", label: "Important Dates", desc: "Timeline & events" },
  { id: "facts", label: "Important Facts", desc: "Memorable highlights" },
];

const ACCEPTED = ".pdf,.docx,.ppt,.pptx,.txt,.jpg,.jpeg,.png,.webp";
const MAX_MB = 20;

type UploadItem = {
  id: string;
  file: File;
  progress: number;
  status: "uploading" | "ready" | "error";
};

function fileIcon(name: string) {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (["jpg", "jpeg", "png", "webp", "gif"].includes(ext)) return FileImage;
  if (["pdf"].includes(ext)) return FileType2;
  return FileText;
}

function formatBytes(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1024 / 1024).toFixed(2)} MB`;
}

function relativeDate(d: Date) {
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return "Just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function placeholderNotes(topic: string, format: NoteFormat, files: { name: string }[]) {
  const fmt = FORMATS.find((f) => f.id === format)!;
  const subject = topic.trim() || "your selected topic";
  const sources = files.length
    ? `\n\n> **Sources analysed:** ${files.map((f) => `\`${f.name}\``).join(", ")}`
    : "";
  const banner = `# ${fmt.label}: ${subject}\n\n*${fmt.desc} • Generated by Raman AI*${sources}\n\n---\n\n`;

  const body: Record<NoteFormat, string> = {
    short: `## Overview\n${subject} is a foundational topic. These notes give you a high-signal recap so you can revise quickly before class, tests, or interviews.\n\n## Why it matters\n- Builds the base for advanced topics\n- Frequently tested in school, college, and competitive exams\n- Connects to real-world problem solving\n\n## Quick recap\n1. Define the core idea in one line.\n2. Identify two or three driving principles.\n3. Apply with a worked example.\n4. Practice three retrieval questions.`,
    detailed: `## 1. Introduction\nA structured walkthrough of **${subject}** with motivation, derivations, examples, and pitfalls.\n\n## 2. Core principles\n- **Principle A** — describes the fundamental behaviour.\n- **Principle B** — extends the model to common scenarios.\n- **Principle C** — handles edge cases.\n\n## 3. Worked example\n\`\`\`\nGiven: input parameters\nStep 1 → apply principle A\nStep 2 → simplify\nStep 3 → conclude\n\`\`\`\n\n## 4. Common mistakes\n- Forgetting to convert units\n- Misreading the question\n- Skipping the verification step\n\n## 5. Further practice\nAttempt three short questions, then revisit the summary.`,
    bullets: `- Topic: **${subject}**\n- Type: Quick-scan revision\n- Key idea 1 — the headline insight\n- Key idea 2 — supporting principle\n- Key idea 3 — edge case to remember\n- Formula / rule worth memorising\n- One worked example\n- Two practice prompts\n- One real-world application`,
    exam: `## Last-mile revision: ${subject}\n\n**Must know**\n- Definition in one sentence\n- Three keywords examiners reward\n- One diagram you can sketch in 30 seconds\n\n**High-yield questions**\n1. State and explain the main principle.\n2. Derive / prove the central result.\n3. Apply to a 4-mark numerical.\n\n**Time budget**: 12 minutes reading, 3 minutes self-quiz.`,
    concepts: `## Key concepts\n1. **Foundation** — the simplest version of the idea.\n2. **Mechanism** — how it actually works.\n3. **Boundary** — when it stops working.\n4. **Connection** — what it links to.\n\n_Anchor each concept with one image, one phrase, and one example._`,
    definitions: `| Term | Definition |\n| --- | --- |\n| Term A | Crisp, exam-ready definition. |\n| Term B | Includes the conditions in which it applies. |\n| Term C | Often confused with Term A — note the difference. |\n| Term D | Sometimes appears with a synonym in textbooks. |`,
    formulae: `## Important formulae\n\n- **Equation 1:** \`y = mx + c\` — relates input to output linearly.\n- **Equation 2:** \`E = mc²\` — energy / mass equivalence.\n- **Equation 3:** \`a² + b² = c²\` — right-triangle relation.\n\n> Memorise the **variables**, the **units**, and one **worked substitution** for each.`,
    faq: `**Q1. What is ${subject} in one line?**\nA crisp single-sentence definition.\n\n**Q2. Why does it appear in exams?**\nIt connects multiple chapters and tests reasoning.\n\n**Q3. What is the most common trap?**\nMisapplying the rule to an edge case.\n\n**Q4. How do I revise it fast?**\nRead the summary, attempt three retrieval questions, then sleep on it.`,
    dates: `| Year | Event |\n| --- | --- |\n| 1687 | Foundational publication |\n| 1865 | Major refinement |\n| 1905 | Modern reformulation |\n| 1969 | Landmark application |\n| 2012 | Contemporary breakthrough |`,
    facts: `- Fact 1 — surprising and memorable.\n- Fact 2 — useful as a quiz tiebreaker.\n- Fact 3 — connects ${subject} to everyday life.\n- Fact 4 — frequently mis-stated in textbooks.\n- Fact 5 — often appears in one-mark MCQs.`,
  };

  return banner + body[format];
}

type SortKey = "recent" | "opened" | "created" | "title";

/** Search input that owns its display value locally so keystrokes render
 * instantly, and pushes updates upstream inside `startTransition` — the
 * heavy filter recompute never blocks typing (in the search box OR the
 * editor). Memoized so unrelated parent renders don't reconcile it. */
const NotesSearchInput = memo(function NotesSearchInput({
  initialValue,
  onChange,
  className,
  placeholder,
}: {
  initialValue: string;
  onChange: (v: string) => void;
  className?: string;
  placeholder?: string;
}) {
  const [value, setValue] = useState(initialValue);
  return (
    <input
      value={value}
      onChange={(e) => {
        const v = e.target.value;
        setValue(v);
        startTransition(() => onChange(v));
      }}
      placeholder={placeholder}
      className={className}
    />
  );
});

function AINotesPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const readingPrefs = useReadingPrefs(user?.id);
  useRestoreScroll("ai.notes.page", { target: "window" });

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  // Sidebar/filter state — updates are scheduled as low-priority transitions
  // (see `setFilter*` wrappers below) so search/folder/sort interactions never
  // block the editor's typing path.
  const [activeFolderId, setActiveFolderIdRaw] = useState<
    string | "all" | "pinned" | "favorites" | "recent"
  >("all");
  const [search, setSearchRaw] = useState("");
  const [sortBy, setSortByRaw] = useState<SortKey>("recent");
  const [subjectFilter, setSubjectFilterRaw] = useState<string>("");
  const setActiveFolderId = useCallback<typeof setActiveFolderIdRaw>(
    (v) => startTransition(() => setActiveFolderIdRaw(v)),
    [],
  );
  const setSearch = useCallback<typeof setSearchRaw>(
    (v) => startTransition(() => setSearchRaw(v)),
    [],
  );
  const setSortBy = useCallback<typeof setSortByRaw>(
    (v) => startTransition(() => setSortByRaw(v)),
    [],
  );
  const setSubjectFilter = useCallback<typeof setSubjectFilterRaw>(
    (v) => startTransition(() => setSubjectFilterRaw(v)),
    [],
  );
  // Deferred copies drive the (expensive) filtered-notes computation so it
  // yields to editor keystrokes on slow devices.
  const searchDeferred = useDeferredValue(search);
  const sortByDeferred = useDeferredValue(sortBy);
  const subjectFilterDeferred = useDeferredValue(subjectFilter);
  const activeFolderIdDeferred = useDeferredValue(activeFolderId);

  const [topic, setTopic] = useState("");
  const [format, setFormat] = useState<NoteFormat>("short");
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [generating, setGenerating] = useState(false);

  // Styled prompt dialog (replaces window.prompt).
  const [promptState, setPromptState] = useState<{
    title: string;
    description?: string;
    defaultValue: string;
    placeholder?: string;
    resolve: (v: string | null) => void;
  } | null>(null);
  const [promptValue, setPromptValue] = useState("");
  const askPrompt = (opts: {
    title: string;
    description?: string;
    defaultValue?: string;
    placeholder?: string;
  }) =>
    new Promise<string | null>((resolve) => {
      setPromptValue(opts.defaultValue ?? "");
      setPromptState({
        title: opts.title,
        description: opts.description,
        defaultValue: opts.defaultValue ?? "",
        placeholder: opts.placeholder,
        resolve,
      });
    });

  // Phase 4.3 — consume PDF selection handoff (topic prefill).
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const { consumeSeed, seedTopic } = await import("@/lib/pdf-handoff");
      const seed = consumeSeed("notes");
      if (!seed || cancelled) return;
      setTopic(seedTopic(seed));
      setFormat("detailed");
      toast.success(`Seeded from "${seed.docTitle}" — click Generate to build notes.`);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Universal LearningContext handoff (Raman → Notes, or any other module).
  const handoff = useStudioHandoff({
    source: "notes",
    onContext: (ctx) => {
      setTopic(ctx.topic);
      if (ctx.difficulty === "easy") setFormat("short");
      else if (ctx.difficulty === "hard") setFormat("detailed");
      toast.success(`Preparing notes on "${ctx.topic}"…`);
    },
  });

  const [title, setTitle] = useState("Untitled Notes");
  const [content, setContent] = useState("");
  // Publish the note markdown to the shared bus so passive observers (TOC,
  // reading progress helpers) can subscribe without receiving it as a prop.
  useEffect(() => {
    notesContentBus.set(content);
  }, [content]);
  const [editingTitle, setEditingTitle] = useState(false);
  const [autoSaveState, setAutoSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const lastSavedRef = useRef<{ title: string; content: string } | null>(null);

  // Regenerate confirmation dialog
  const [regenConfirmOpen, setRegenConfirmOpen] = useState(false);

  // Async PDF cache — keyed by `${noteId}:${contentHash}`
  const pdfCache = useRef<Map<string, { blob: Blob; filename: string }>>(new Map());
  const [pdfStatus, setPdfStatus] = useState<"idle" | "building" | "ready" | "error">("idle");
  const pdfKeyRef = useRef<string>("");
  function hashString(s: string): string {
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return String(h >>> 0);
  }

  const { data: folders = [] } = useQuery({
    queryKey: ["ai-folders", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_note_folders")
        .select("*")
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data;
    },
  });

  const { data: notes = [] } = useQuery({
    queryKey: ["ai-notes", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_notes")
        .select("*")
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const allSubjects = useMemo(() => {
    const set = new Set<string>();
    for (const n of notes) if (n.subject) set.add(n.subject);
    return Array.from(set).sort();
  }, [notes]);

  const filteredNotes = useMemo(() => {
    let list = notes;
    if (activeFolderIdDeferred === "pinned") list = list.filter((n) => n.pinned);
    else if (activeFolderIdDeferred === "favorites") list = list.filter((n) => n.favorited);
    else if (activeFolderIdDeferred === "recent")
      list = [...list]
        .filter((n) => n.last_opened_at)
        .sort((a, b) => (b.last_opened_at ?? "").localeCompare(a.last_opened_at ?? ""))
        .slice(0, 20);
    else if (activeFolderIdDeferred !== "all")
      list = list.filter((n) => n.folder_id === activeFolderIdDeferred);
    if (subjectFilterDeferred) list = list.filter((n) => n.subject === subjectFilterDeferred);
    if (searchDeferred.trim()) {
      const q = searchDeferred.toLowerCase();
      list = list.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          (n.content ?? "").toLowerCase().includes(q) ||
          (n.topic ?? "").toLowerCase().includes(q) ||
          (n.subject ?? "").toLowerCase().includes(q) ||
          (n.tags ?? []).some((t: string) => t.toLowerCase().includes(q)),
      );
    }
    const sorted = [...list].sort((a, b) => {
      if (sortByDeferred === "opened") {
        return (b.last_opened_at ?? b.updated_at ?? "").localeCompare(
          a.last_opened_at ?? a.updated_at ?? "",
        );
      }
      if (sortByDeferred === "created")
        return (b.created_at ?? "").localeCompare(a.created_at ?? "");
      if (sortByDeferred === "title") return (a.title ?? "").localeCompare(b.title ?? "");
      return (b.updated_at ?? "").localeCompare(a.updated_at ?? "");
    });
    // Pins float to the top when viewing "all"
    if (activeFolderIdDeferred === "all") {
      sorted.sort((a, b) => Number(b.pinned) - Number(a.pinned));
    }
    return sorted;
  }, [notes, activeFolderIdDeferred, searchDeferred, sortByDeferred, subjectFilterDeferred]);

  // load active note into editor + touch last_opened_at
  useEffect(() => {
    if (!activeNoteId) return;
    const n = notes.find((x) => x.id === activeNoteId);
    if (!n) return;
    setTitle(n.title);
    setContent(n.content ?? "");
    setTopic(n.topic ?? "");
    setFormat((n.format as NoteFormat) ?? "short");
    lastSavedRef.current = { title: n.title, content: n.content ?? "" };
    setAutoSaveState("saved");
    setLastSavedAt(n.updated_at ? new Date(n.updated_at) : new Date());
    // Restore scroll position (persisted per note in localStorage) after render.
    try {
      const raw = localStorage.getItem(`ai-notes:scroll:${activeNoteId}`);
      const y = raw ? Number(raw) : 0;
      if (Number.isFinite(y) && y > 0) {
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            window.scrollTo({ top: y, behavior: "auto" });
          }),
        );
      } else {
        window.scrollTo({ top: 0, behavior: "auto" });
      }
    } catch {
      /* ignore storage errors */
    }
    // fire-and-forget: record recency
    supabase
      .from("ai_notes")
      .update({ last_opened_at: new Date().toISOString() })
      .eq("id", activeNoteId)
      .then(() => qc.invalidateQueries({ queryKey: ["ai-notes"] }));
  }, [activeNoteId, notes, qc]);

  // Persist scroll position for the active note (debounced).
  useEffect(() => {
    if (!activeNoteId) return;
    let raf = 0;
    let last = 0;
    const save = () => {
      const now = Date.now();
      if (now - last < 300) return;
      last = now;
      try {
        localStorage.setItem(`ai-notes:scroll:${activeNoteId}`, String(window.scrollY));
      } catch {
        /* ignore */
      }
    };
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(save);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
      save();
    };
  }, [activeNoteId]);

  // auto-save (debounced) for active note
  useEffect(() => {
    if (!activeNoteId) return;
    const last = lastSavedRef.current;
    if (last && last.title === title && last.content === content) return;
    setAutoSaveState("saving");
    const t = setTimeout(async () => {
      const { error } = await supabase
        .from("ai_notes")
        .update({ title, content })
        .eq("id", activeNoteId);
      if (!error) {
        lastSavedRef.current = { title, content };
        setAutoSaveState("saved");
        setLastSavedAt(new Date());
        qc.invalidateQueries({ queryKey: ["ai-notes"] });
      }
    }, 800);
    return () => clearTimeout(t);
  }, [title, content, activeNoteId, qc]);

  // upload helpers
  function handleFiles(files: FileList | File[]) {
    const arr = Array.from(files);
    for (const f of arr) {
      if (f.size > MAX_MB * 1024 * 1024) {
        toast.error(`${f.name} exceeds ${MAX_MB} MB`);
        continue;
      }
      const id = crypto.randomUUID();
      setUploads((u) => [...u, { id, file: f, progress: 0, status: "uploading" }]);
      // Simulated progress for placeholder; real upload happens at generation time.
      let p = 0;
      const tick = setInterval(() => {
        p += Math.random() * 25 + 10;
        if (p >= 100) {
          clearInterval(tick);
          setUploads((u) =>
            u.map((x) => (x.id === id ? { ...x, progress: 100, status: "ready" } : x)),
          );
        } else {
          setUploads((u) => u.map((x) => (x.id === id ? { ...x, progress: p } : x)));
        }
      }, 180);
    }
  }

  function removeUpload(id: string) {
    setUploads((u) => u.filter((x) => x.id !== id));
  }

  /** Rotates the message of an in-flight sonner loading toast. */
  function rotateToast(id: string | number, pool: string[], intervalMs = 2200) {
    let i = Math.floor(Math.random() * pool.length);
    toast.loading(pool[i], { id });
    const handle = setInterval(() => {
      i = (i + 1) % pool.length;
      toast.loading(pool[i], { id });
    }, intervalMs);
    return () => clearInterval(handle);
  }

  async function uploadFilesToBucket(): Promise<
    { bucket: string; path: string; name: string; mimeType: string }[]
  > {
    if (!user || uploads.length === 0) return [];
    const refs: { bucket: string; path: string; name: string; mimeType: string }[] = [];
    for (const u of uploads) {
      const path = `${user.id}/notes-${Date.now()}-${u.file.name}`;
      const { error } = await supabase.storage.from("tutor-uploads").upload(path, u.file);
      if (error) {
        toast.error(`Failed to upload ${u.file.name}`);
        continue;
      }
      refs.push({
        bucket: "tutor-uploads",
        path,
        name: u.file.name,
        mimeType: u.file.type || "application/octet-stream",
      });
    }
    return refs;
  }

  async function generate() {
    if (!topic.trim() && uploads.length === 0) {
      toast.error("Add a topic or upload a file");
      return;
    }
    setGenerating(true);
    const tid = toast.loading(NOTES_MESSAGES[0]);
    const stop = rotateToast(tid, NOTES_MESSAGES);
    try {
      const attachments = await uploadFilesToBucket();
      const { generateNotes } = await import("@/lib/ai.functions");
      const res: any = await generateNotes({
        data: {
          topic: topic.trim() || undefined,
          format,
          attachments: attachments.length ? attachments : undefined,
        },
      });
      const md = res.content || "";
      const newTitle = topic.trim()
        ? `${FORMATS.find((f) => f.id === format)!.label}: ${topic.trim()}`
        : `${FORMATS.find((f) => f.id === format)!.label}`;
      const wordCount = md.trim().split(/\s+/).filter(Boolean).length;
      const readingTime = Math.max(1, Math.round(wordCount / 200));
      const inferredSubject = (topic.trim().split(/[:\-—,]/)[0] || "").trim().slice(0, 40) || null;
      const modelUsed = res?.debug?.model ?? res?.model ?? "gemini-2.5-flash";
      const { data, error } = await supabase
        .from("ai_notes")
        .insert({
          user_id: user!.id,
          folder_id:
            activeFolderId !== "all" &&
            activeFolderId !== "pinned" &&
            activeFolderId !== "favorites" &&
            activeFolderId !== "recent"
              ? activeFolderId
              : null,
          title: newTitle,
          topic: topic.trim() || null,
          format,
          content: md,
          source_files: uploads.map((u) => ({
            name: u.file.name,
            size: u.file.size,
            type: u.file.type,
          })),
          subject: inferredSubject,
          reading_time_minutes: readingTime,
          ai_model: modelUsed,
          last_opened_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (error) {
        toast.error("Couldn't save your notes", {
          id: tid,
          description: "Please try again in a moment.",
        });
        return;
      }
      qc.invalidateQueries({ queryKey: ["ai-notes"] });
      setActiveNoteId(data.id);
      void recordLearningEvent({
        event_type: "note_created",
        source: "ai-notes",
        subject: inferredSubject,
        topic: topic.trim() || null,
        metadata: { note_id: data.id, format, reading_time_minutes: readingTime },
      });
      setUploads([]);
      toast.success("✅ Notes created successfully", { id: tid });
      const cheer = pickEncouragement();
      if (cheer) setTimeout(() => toast(cheer, { duration: 2200 }), 600);
    } catch (e: any) {
      const fe = friendlyError(e?.code, e?.message);
      toast.error(fe.title, { id: tid, description: fe.body });
    } finally {
      stop();
      setGenerating(false);
    }
  }

  function requestRegenerate() {
    if (!activeNoteId) return;
    setRegenConfirmOpen(true);
  }

  async function regenerate() {
    if (!activeNoteId) return;
    setRegenConfirmOpen(false);
    setGenerating(true);
    const tid = toast.loading(NOTES_MESSAGES[0]);
    const stop = rotateToast(tid, NOTES_MESSAGES);
    try {
      const { generateNotes } = await import("@/lib/ai.functions");
      const res: any = await generateNotes({ data: { topic: topic.trim() || title, format } });
      setContent(res.content || "");
      toast.success("✅ Notes regenerated", { id: tid });
    } catch (e: any) {
      const fe = friendlyError(e?.code, e?.message);
      toast.error(fe.title, { id: tid, description: fe.body });
    } finally {
      stop();
      setGenerating(false);
    }
  }

  async function deleteNote(id: string) {
    if (!confirm("Delete this note?")) return;
    await supabase.from("ai_notes").delete().eq("id", id);
    if (activeNoteId === id) setActiveNoteId(null);
    qc.invalidateQueries({ queryKey: ["ai-notes"] });
  }

  async function togglePin(id: string, pinned: boolean) {
    await supabase.from("ai_notes").update({ pinned: !pinned }).eq("id", id);
    qc.invalidateQueries({ queryKey: ["ai-notes"] });
  }

  async function toggleFav(id: string, favorited: boolean) {
    await supabase.from("ai_notes").update({ favorited: !favorited }).eq("id", id);
    qc.invalidateQueries({ queryKey: ["ai-notes"] });
  }

  async function editSubject(id: string, current: string | null) {
    const v = await askPrompt({
      title: "Edit subject",
      description: "Group this note under a subject.",
      defaultValue: current ?? "",
      placeholder: "e.g. Physics, Biology, History",
    });
    if (v === null) return;
    await supabase
      .from("ai_notes")
      .update({ subject: v.trim() || null })
      .eq("id", id);
    qc.invalidateQueries({ queryKey: ["ai-notes"] });
  }

  async function editTags(id: string, current: string[]) {
    const v = await askPrompt({
      title: "Edit tags",
      description: "Comma-separated. Up to 10 tags.",
      defaultValue: (current ?? []).join(", "),
      placeholder: "revision, exam-ready, chapter-3",
    });
    if (v === null) return;
    const tags = v
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 10);
    await supabase.from("ai_notes").update({ tags }).eq("id", id);
    qc.invalidateQueries({ queryKey: ["ai-notes"] });
  }

  async function createFolder() {
    const name = await askPrompt({
      title: "Create folder",
      description: "Organise related notes together.",
      placeholder: "Folder name",
    });
    if (!name || !name.trim()) return;
    await supabase.from("ai_note_folders").insert({ user_id: user!.id, name: name.trim() });
    qc.invalidateQueries({ queryKey: ["ai-folders"] });
  }

  function copyNotes() {
    navigator.clipboard.writeText(content);
    toast.success("Copied to clipboard");
  }

  const [exportingPDF, setExportingPDF] = useState(false);

  // Background PDF pre-build: after content settles, build & cache the PDF blob
  // so "Export PDF" is instant. Rebuilds only when content/title changes.
  useEffect(() => {
    if (!activeNoteId || !content.trim()) {
      setPdfStatus("idle");
      return;
    }
    const key = `${activeNoteId}:${hashString(title)}:${hashString(content)}`;
    pdfKeyRef.current = key;
    if (pdfCache.current.has(key)) {
      setPdfStatus("ready");
      return;
    }
    setPdfStatus("building");
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const { buildNotesPDF } = await loadPdfExport();
        const built = await buildNotesPDF({
          title: title || "Anusandhan Notes",
          subject: topic || FORMATS.find((f) => f.id === format)?.label,
          markdown: content,
          brand: "Anusandhan",
        });
        if (cancelled || pdfKeyRef.current !== key) return;
        pdfCache.current.set(key, built);
        if (pdfCache.current.size > 8) {
          const firstKey = pdfCache.current.keys().next().value;
          if (firstKey) pdfCache.current.delete(firstKey);
        }
        setPdfStatus("ready");
      } catch {
        if (!cancelled) setPdfStatus("error");
      }
    }, 1200);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [activeNoteId, title, content, topic, format]);

  async function downloadPDF() {
    if (!content.trim()) {
      toast.error("Nothing to export yet");
      return;
    }
    const key = `${activeNoteId}:${hashString(title)}:${hashString(content)}`;
    const cached = pdfCache.current.get(key);
    if (cached) {
      const { saveBlob } = await loadPdfExport();
      saveBlob(cached.blob, cached.filename);
      toast.success("✅ PDF downloaded");
      return;
    }
    setExportingPDF(true);
    const t = toast.loading(PDF_MESSAGES[0]);
    const stop = rotateToast(t, PDF_MESSAGES, 1600);
    try {
      const { buildNotesPDF, saveBlob } = await loadPdfExport();
      const built = await buildNotesPDF({
        title: title || "Anusandhan Notes",
        subject: topic || FORMATS.find((f) => f.id === format)?.label,
        markdown: content,
        brand: "Anusandhan",
      });
      pdfCache.current.set(key, built);
      setPdfStatus("ready");
      saveBlob(built.blob, built.filename);
      toast.success("✅ PDF downloaded", { id: t });
    } catch (e: unknown) {
      const fe = friendlyError("server", e instanceof Error ? e.message : undefined);
      toast.error(fe.title, { id: t, description: fe.body });
    } finally {
      stop();
      setExportingPDF(false);
    }
  }

  async function printNotes() {
    if (!content.trim()) {
      toast.error("Nothing to print yet");
      return;
    }
    await new Promise((r) => requestAnimationFrame(r));
    window.print();
  }

  return (
    <AppShell>
      <PageCanvas>
        <FloatingFocusButton module="notes" />
        <div className="print:block">
          {/* Sidebar (drawer only) */}
          <aside
            className={`fixed inset-y-0 left-0 z-40 w-[300px] bg-card border-r border-border p-3 flex flex-col overflow-y-auto ${sidebarOpen ? "" : "hidden"} print:hidden`}
          >
            <div className="flex items-center gap-2 mb-2">
              <button
                onClick={createFolder}
                className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-muted hover:bg-muted/80"
              >
                <FolderPlus className="size-3.5" /> New folder
              </button>
              <button
                onClick={() => {
                  setActiveNoteId(null);
                  setTitle("Untitled Notes");
                  setContent("");
                  setTopic("");
                  setUploads([]);
                }}
                className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-brand text-brand-foreground hover:opacity-90"
              >
                <Plus className="size-3.5" /> New
              </button>
            </div>
            <div className="relative mb-2">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
              <NotesSearchInput
                initialValue={search}
                onChange={setSearch}
                placeholder="Search notes…"
                className="w-full pl-8 pr-2 py-2 text-sm bg-surface border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div className="space-y-0.5 mb-2">
              <FolderRow
                active={activeFolderId === "all"}
                onClick={() => setActiveFolderId("all")}
                icon={Folder}
                label="All notes"
                count={notes.length}
              />
              <FolderRow
                active={activeFolderId === "recent"}
                onClick={() => setActiveFolderId("recent")}
                icon={Clock}
                label="Recently used"
                count={notes.filter((n) => n.last_opened_at).length}
              />
              <FolderRow
                active={activeFolderId === "pinned"}
                onClick={() => setActiveFolderId("pinned")}
                icon={Pin}
                label="Pinned"
                count={notes.filter((n) => n.pinned).length}
              />
              <FolderRow
                active={activeFolderId === "favorites"}
                onClick={() => setActiveFolderId("favorites")}
                icon={Star}
                label="Favorites"
                count={notes.filter((n) => n.favorited).length}
              />
              {folders.map((f) => (
                <FolderRow
                  key={f.id}
                  active={activeFolderId === f.id}
                  onClick={() => setActiveFolderId(f.id)}
                  icon={Folder}
                  label={f.name}
                  count={notes.filter((n) => n.folder_id === f.id).length}
                />
              ))}
            </div>

            {/* Filter + sort */}
            <div className="grid grid-cols-2 gap-1.5 mb-2">
              <label className="relative">
                <BookOpen className="absolute left-2 top-1/2 -translate-y-1/2 size-3 text-muted-foreground pointer-events-none" />
                <select
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  className="w-full appearance-none pl-6 pr-2 py-1.5 text-[11px] bg-surface border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">All subjects</option>
                  {allSubjects.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <label className="relative">
                <ArrowUpDown className="absolute left-2 top-1/2 -translate-y-1/2 size-3 text-muted-foreground pointer-events-none" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortKey)}
                  className="w-full appearance-none pl-6 pr-2 py-1.5 text-[11px] bg-surface border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="recent">Recently updated</option>
                  <option value="opened">Recently opened</option>
                  <option value="created">Newest first</option>
                  <option value="title">Title A–Z</option>
                </select>
              </label>
            </div>

            <div className="flex-1 overflow-y-auto -mx-1 px-1 border-t border-border pt-2 space-y-1.5">
              {filteredNotes.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-6">
                  No notes match your filters.
                </p>
              ) : (
                filteredNotes.map((n) => (
                  <div
                    key={n.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setActiveNoteId(n.id);
                      setSidebarOpen(false);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setActiveNoteId(n.id);
                        setSidebarOpen(false);
                      }
                    }}
                    className={`w-full text-left p-2.5 rounded-xl text-xs group transition cursor-pointer border ${activeNoteId === n.id ? "bg-brand-soft border-brand/40" : "border-transparent hover:bg-muted hover:border-border"}`}
                  >
                    <div className="flex items-start gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1">
                          {n.pinned && <Pin className="size-3 text-brand shrink-0" />}
                          {n.favorited && (
                            <Star className="size-3 text-amber-500 fill-amber-500 shrink-0" />
                          )}
                          <p className="font-semibold truncate">{n.title}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1 mt-1 text-[10px] text-muted-foreground">
                          {n.subject && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-brand/10 text-brand font-medium">
                              <BookOpen className="size-2.5" />
                              {n.subject}
                            </span>
                          )}
                          <span>
                            {new Date(n.updated_at).toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric",
                            })}
                          </span>
                          {n.reading_time_minutes && (
                            <span className="inline-flex items-center gap-0.5">
                              <Clock className="size-2.5" />
                              {n.reading_time_minutes}m
                            </span>
                          )}
                          {n.ai_model && (
                            <span className="inline-flex items-center gap-0.5">
                              <Cpu className="size-2.5" />
                              {String(n.ai_model).replace("gemini-2.5-", "g-")}
                            </span>
                          )}
                        </div>
                        {n.tags && n.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {n.tags.slice(0, 3).map((t: string) => (
                              <span
                                key={t}
                                className="text-[10px] px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground"
                              >
                                #{t}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col gap-0.5 opacity-0 group-hover:opacity-100 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFav(n.id, n.favorited);
                          }}
                          title={n.favorited ? "Unfavorite" : "Favorite"}
                          className="p-1 hover:bg-amber-500/10 rounded"
                        >
                          <Star
                            className={`size-3 ${n.favorited ? "text-amber-500 fill-amber-500" : "text-muted-foreground"}`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            editTags(n.id, n.tags ?? []);
                          }}
                          title="Edit tags"
                          className="p-1 hover:bg-brand/10 rounded"
                        >
                          <TagIcon className="size-3 text-muted-foreground" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            editSubject(n.id, n.subject);
                          }}
                          title="Edit subject"
                          className="p-1 hover:bg-brand/10 rounded"
                        >
                          <BookOpen className="size-3 text-muted-foreground" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteNote(n.id);
                          }}
                          title="Delete"
                          className="p-1 hover:bg-destructive/10 rounded"
                        >
                          <Trash2 className="size-3 text-destructive" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </aside>

          {/* Main */}
          <PageShell>
            {!activeNoteId ? (
              <>
                <PageHeader
                  eyebrow="Notes"
                  title="Your study workspace"
                  subtitle="Read and revise your notes. Generate new ones when you need them."
                  actions={
                    <button
                      onClick={() => setSidebarOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-card text-xs font-semibold text-foreground hover:bg-muted"
                    >
                      <Menu className="size-3.5" /> Folders
                    </button>
                  }
                />

                {/* 1. Continue Learning */}
                {notes.length > 3 && (
                  <Section title="Continue learning">
                    <ul className="divide-y divide-border/60">
                      {notes
                        .slice()
                        .sort((a, b) =>
                          (b.last_opened_at ?? b.updated_at ?? "").localeCompare(
                            a.last_opened_at ?? a.updated_at ?? "",
                          ),
                        )
                        .slice(0, 3)
                        .map((n) => {
                          const when = new Date(n.last_opened_at ?? n.updated_at ?? Date.now());
                          return (
                            <li key={n.id}>
                              <ListRow
                                onClick={() => setActiveNoteId(n.id)}
                                icon={<FileText className="size-4" />}
                                title={n.title}
                                meta={`${n.subject ?? "General"} · ${relativeDate(when)}${n.reading_time_minutes ? ` · ${n.reading_time_minutes} min read` : ""}`}
                              />
                            </li>
                          );
                        })}
                    </ul>
                  </Section>
                )}

                {/* 2. Notes Library — compact rows */}
                <Section
                  title="Notes library"
                  action={
                    <span className="text-xs">
                      {filteredNotes.length} of {notes.length}
                    </span>
                  }
                >
                  <div className="relative mb-3">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground pointer-events-none" />
                    <NotesSearchInput
                      initialValue={search}
                      onChange={setSearch}
                      placeholder="Search notes…"
                      className="w-full pl-9 pr-3 py-2 text-sm bg-transparent border border-border/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                  {filteredNotes.length === 0 ? (
                    <EmptyState
                      icon="📝"
                      title={notes.length === 0 ? "No notes yet" : "No notes match your search"}
                      subtitle={
                        notes.length === 0
                          ? "Generate your first note below."
                          : "Try a different keyword."
                      }
                    />
                  ) : (
                    <ul className="divide-y divide-border/60">
                      {filteredNotes.slice(0, 12).map((n) => {
                        const when = new Date(n.updated_at ?? Date.now());
                        return (
                          <li key={n.id}>
                            <ListRow
                              onClick={() => setActiveNoteId(n.id)}
                              icon={
                                n.pinned ? (
                                  <Pin className="size-4 text-brand" />
                                ) : n.favorited ? (
                                  <Star className="size-4 text-amber-500 fill-amber-500" />
                                ) : (
                                  <FileText className="size-4" />
                                )
                              }
                              title={n.title}
                              meta={`${n.subject ?? "General"} · ${relativeDate(when)}${n.reading_time_minutes ? ` · ${n.reading_time_minutes} min` : ""}`}
                            />
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </Section>

                {/* 3. Generate Notes — compact entry point */}
                <Section title="Generate notes">
                  {handoff.banner}
                  <GeneratorPanel
                    topic={topic}
                    setTopic={setTopic}
                    format={format}
                    setFormat={setFormat}
                    uploads={uploads}
                    setUploads={setUploads}
                    handleFiles={handleFiles}
                    removeUpload={removeUpload}
                    generating={generating}
                    onGenerate={generate}
                  />
                </Section>

                {/* 5. Raman recommends — single */}
                {notes.length > 0 && (
                  <Section title="Raman recommends">
                    <RamanRecommends
                      items={[
                        {
                          key: "quiz",
                          icon: "🧠",
                          label: "Quiz yourself on your last note",
                          sub: "Test what you just learned",
                          to: "/ai/quiz-studio",
                        },
                      ]}
                    />
                  </Section>
                )}
              </>
            ) : (
              <>
                <ReadingProgress />
                <NotebookToc containerId="printable-note" />
                <article
                  className="bg-card border border-border/60 rounded-2xl overflow-hidden"
                  data-print-document
                >
                  <div className="hidden print:block mb-8 border-b border-slate-200 pb-4">
                    <div className="flex items-center justify-between gap-6">
                      <div className="flex items-center gap-3">
                        <div className="size-10 rounded-xl bg-slate-900 text-white grid place-items-center font-bold">
                          A
                        </div>
                        <div>
                          <div className="font-heading text-lg font-bold text-slate-950">
                            Anusandhan
                          </div>
                          <div className="text-xs text-slate-500">AI learning notes</div>
                        </div>
                      </div>
                      <div className="text-right text-xs text-slate-500">
                        <div>
                          {new Date().toLocaleDateString(undefined, {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          })}
                        </div>
                        <div>{topic || FORMATS.find((f) => f.id === format)?.label}</div>
                      </div>
                    </div>
                    <h1 className="mt-6 font-heading text-2xl font-bold text-slate-950">{title}</h1>
                  </div>
                  <header className="sticky top-[2px] z-10 bg-card/95 backdrop-blur px-2 sm:px-4 py-3 border-b border-border/60 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 print:hidden">
                    <button
                      onClick={() => setActiveNoteId(null)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                      aria-label="Back to notes"
                    >
                      <ChevronRight className="size-4 rotate-180" />
                      <span className="hidden sm:inline">Back</span>
                    </button>
                    <div className="min-w-0 text-center sm:text-left">
                      {editingTitle ? (
                        <input
                          autoFocus
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          onBlur={() => setEditingTitle(false)}
                          onKeyDown={(e) => e.key === "Enter" && setEditingTitle(false)}
                          className="w-full text-base sm:text-lg font-semibold bg-transparent border-b border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded"
                        />
                      ) : (
                        <button
                          onClick={() => setEditingTitle(true)}
                          className="text-left w-full min-w-0 group"
                        >
                          <h1 className="font-heading text-base sm:text-lg font-semibold truncate">
                            {title}
                          </h1>
                        </button>
                      )}
                      <div className="text-[11px] text-muted-foreground truncate">
                        <AutoSaveBadge state={autoSaveState} at={lastSavedAt} />
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => setSidebarOpen(true)}
                        className="inline-flex items-center justify-center size-9 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                        aria-label="Search notes"
                        title="Search"
                      >
                        <Search className="size-4" />
                      </button>
                      <ReadingPreferencesButton
                        prefs={readingPrefs.prefs}
                        onChange={readingPrefs.update}
                        onReset={readingPrefs.reset}
                      />
                      <NoteOverflowMenu
                        pinned={notes.find((n) => n.id === activeNoteId)?.pinned ?? false}
                        onPin={() =>
                          togglePin(
                            activeNoteId,
                            notes.find((n) => n.id === activeNoteId)?.pinned ?? false,
                          )
                        }
                        onCopy={copyNotes}
                        onPrint={printNotes}
                        onRegenerate={requestRegenerate}
                        onDownloadPDF={downloadPDF}
                        onDelete={() => activeNoteId && deleteNote(activeNoteId)}
                        regenerating={generating}
                        exportingPDF={exportingPDF}
                        pdfStatus={pdfStatus}
                      />
                    </div>
                  </header>

                  <main
                    id="note-main"
                    className={`p-4 sm:p-6 lg:p-8 print:p-0 ${readingPrefs.surfaceClass}`}
                  >
                    {generating ? (
                      <div className="flex items-center gap-3 text-muted-foreground py-12 justify-center">
                        <Loader2 className="size-5 animate-spin text-brand" /> Generating fresh
                        notes…
                      </div>
                    ) : (
                      <div id="printable-note" className="mx-auto max-w-[62rem]">
                        {(() => {
                          const activeNote = notes.find((n) => n.id === activeNoteId);
                          const words = (content ?? "").trim().split(/\s+/).filter(Boolean).length;
                          const reading = Math.max(1, Math.round(words / 200));
                          const revision = Math.max(1, Math.round(reading * 0.4));
                          const difficulty: "Beginner" | "Intermediate" | "Advanced" =
                            format === "detailed" || format === "exam"
                              ? "Advanced"
                              : format === "short" || format === "bullets"
                                ? "Beginner"
                                : "Intermediate";
                          const studentName =
                            (user?.user_metadata?.full_name as string | undefined) ||
                            user?.email?.split("@")[0];
                          return (
                            <>
                              <NoteMetaStrip
                                subject={activeNote?.subject || topic || undefined}
                                difficulty={difficulty}
                                readingMinutes={activeNote?.reading_time_minutes ?? reading}
                                revisionMinutes={revision}
                                wordCount={words}
                                createdAt={activeNote?.created_at ?? null}
                                updatedAt={activeNote?.updated_at ?? null}
                              />
                              <StudyLayer
                                note={{
                                  id: activeNoteId!,
                                  title,
                                  subject: activeNote?.subject ?? null,
                                  topic: activeNote?.topic ?? topic ?? null,
                                  format,
                                  difficulty,
                                }}
                                content={content}
                              >
                                {(displayed) => (
                                  <NotebookPage
                                    title={title}
                                    subject={activeNote?.subject || topic || undefined}
                                    chapter={FORMATS.find((f) => f.id === format)?.label}
                                    createdAt={activeNote?.created_at ?? null}
                                    updatedAt={activeNote?.updated_at ?? null}
                                    pageNumber={1}
                                    totalPages={1}
                                    studentName={studentName}
                                    readingMinutes={activeNote?.reading_time_minutes ?? reading}
                                    revisionMinutes={revision}
                                    wordCount={words}
                                    difficulty={difficulty}
                                    showCover
                                  >
                                    <NotebookMarkdown text={displayed} />
                                  </NotebookPage>
                                )}
                              </StudyLayer>
                            </>
                          );
                        })()}
                        {/* Hidden mirror for PDF export path which reads MarkdownView styling */}
                        <div className="hidden print:hidden">
                          <MarkdownView text={content} />
                        </div>
                      </div>
                    )}
                  </main>
                </article>
                {/* Ask Raman is now part of the sticky Study Toolbar (Slice B). */}
              </>
            )}
          </PageShell>
        </div>

        <Dialog
          open={promptState !== null}
          onOpenChange={(open) => {
            if (!open && promptState) {
              promptState.resolve(null);
              setPromptState(null);
            }
          }}
        >
          <DialogContent className="sm:max-w-md">
            {promptState && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  promptState.resolve(promptValue);
                  setPromptState(null);
                }}
              >
                <DialogHeader>
                  <DialogTitle>{promptState.title}</DialogTitle>
                  {promptState.description && (
                    <DialogDescription>{promptState.description}</DialogDescription>
                  )}
                </DialogHeader>
                <div className="py-3">
                  <Input
                    autoFocus
                    value={promptValue}
                    onChange={(e) => setPromptValue(e.target.value)}
                    placeholder={promptState.placeholder}
                  />
                </div>
                <DialogFooter>
                  <button
                    type="button"
                    onClick={() => {
                      promptState.resolve(null);
                      setPromptState(null);
                    }}
                    className="h-10 px-4 rounded-full border border-border text-sm font-semibold hover:bg-muted"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="h-10 px-5 rounded-full bg-brand text-brand-foreground text-sm font-semibold hover:opacity-95"
                  >
                    Save
                  </button>
                </DialogFooter>
              </form>
            )}
          </DialogContent>
        </Dialog>

        <Dialog open={regenConfirmOpen} onOpenChange={setRegenConfirmOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Replace this note?</DialogTitle>
              <DialogDescription>
                Regenerating will overwrite the current content with a fresh AI version. The
                existing note cannot be automatically restored.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <button
                type="button"
                onClick={() => setRegenConfirmOpen(false)}
                className="h-10 px-4 rounded-full border border-border text-sm font-semibold hover:bg-muted"
              >
                Keep Current
              </button>
              <button
                type="button"
                onClick={regenerate}
                className="h-10 px-5 rounded-full bg-brand text-brand-foreground text-sm font-semibold hover:opacity-95 inline-flex items-center gap-1.5"
              >
                <Sparkles className="size-4" /> Generate New Version
              </button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </PageCanvas>
    </AppShell>
  );
}

function FolderRow({
  icon: Icon,
  label,
  count,
  active,
  onClick,
}: {
  icon: any;
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${active ? "bg-brand text-brand-foreground" : "hover:bg-muted text-muted-foreground hover:text-foreground"}`}
    >
      <Icon className="size-3.5" />
      <span className="flex-1 text-left truncate">{label}</span>
      <span
        className={`text-[10px] px-1.5 py-0.5 rounded-full ${active ? "bg-brand-foreground/20" : "bg-muted"}`}
      >
        {count}
      </span>
    </button>
  );
}

function ToolBtn({
  icon: Icon,
  label,
  onClick,
  loading,
}: {
  icon: any;
  label: string;
  onClick: () => void;
  loading?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={loading}
      className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-muted hover:bg-muted/80 disabled:opacity-50"
    >
      {loading ? <Loader2 className="size-3.5 animate-spin" /> : <Icon className="size-3.5" />}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

type MenuItem = {
  icon: any;
  label: string;
  onClick: () => void;
  loading?: boolean;
  danger?: boolean;
  hint?: string;
};
type MenuGroup = { label: string; items: MenuItem[] };

function NoteOverflowMenu(props: {
  pinned: boolean;
  onPin: () => void;
  onCopy: () => void;
  onPrint: () => void;
  onRegenerate: () => void;
  onDownloadPDF?: () => void;
  onDelete?: () => void;
  regenerating?: boolean;
  exportingPDF?: boolean;
  pdfStatus?: "idle" | "building" | "ready" | "error";
}) {
  const {
    pinned,
    onPin,
    onCopy,
    onPrint,
    onRegenerate,
    onDownloadPDF,
    onDelete,
    regenerating,
    exportingPDF,
    pdfStatus,
  } = props;
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const pdfHint =
    pdfStatus === "building"
      ? "Preparing…"
      : pdfStatus === "ready"
        ? "Ready"
        : pdfStatus === "error"
          ? "Retry"
          : undefined;

  const groups: MenuGroup[] = [
    {
      label: "Study",
      items: [
        { icon: pinned ? PinOff : Pin, label: pinned ? "Unpin" : "Pin", onClick: onPin },
        { icon: Copy, label: "Copy text", onClick: onCopy },
      ],
    },
    {
      label: "Export",
      items: [
        ...(onDownloadPDF
          ? [
              {
                icon: FileDown,
                label: "Export PDF",
                onClick: onDownloadPDF,
                loading: exportingPDF,
                hint: pdfHint,
              },
            ]
          : []),
        { icon: Printer, label: "Print", onClick: onPrint },
      ],
    },
    {
      label: "AI",
      items: [
        { icon: RefreshCw, label: "Regenerate", onClick: onRegenerate, loading: regenerating },
      ],
    },
    ...(onDelete
      ? [
          {
            label: "Danger zone",
            items: [{ icon: Trash2, label: "Delete", onClick: onDelete, danger: true }],
          },
        ]
      : []),
  ];

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label="More actions"
        className="inline-flex items-center justify-center min-h-11 min-w-11 rounded-xl bg-muted hover:bg-muted/80"
      >
        <MoreVertical className="size-4" />
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-64 bg-card border border-border rounded-xl shadow-lg z-30 overflow-hidden py-1">
          {groups.map((g, gi) => (
            <div key={g.label} className={gi > 0 ? "border-t border-border/60 mt-1 pt-1" : ""}>
              <div className="px-3 pt-1.5 pb-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                {g.label}
              </div>
              {g.items.map((it) => (
                <button
                  key={it.label}
                  onClick={() => {
                    setOpen(false);
                    it.onClick();
                  }}
                  disabled={it.loading}
                  className={`w-full flex items-center gap-2 px-3 py-2 text-sm text-left disabled:opacity-60 ${it.danger ? "text-destructive hover:bg-destructive/10" : "hover:bg-muted"}`}
                >
                  {it.loading ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <it.icon className="size-4" />
                  )}
                  <span className="flex-1">{it.label}</span>
                  {it.hint && (
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full ${it.hint === "Ready" ? "bg-success/15 text-success" : "bg-muted text-muted-foreground"}`}
                    >
                      {it.hint}
                    </span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function NoteMetaStrip(props: {
  subject?: string;
  difficulty?: "Beginner" | "Intermediate" | "Advanced";
  readingMinutes: number;
  revisionMinutes: number;
  wordCount: number;
  createdAt?: string | null;
  updatedAt?: string | null;
}) {
  const { subject, difficulty, readingMinutes, revisionMinutes, wordCount, createdAt, updatedAt } =
    props;
  const progress = useScrollProgress();
  const fmt = (d?: string | null) => {
    if (!d) return null;
    const dt = new Date(d);
    if (Number.isNaN(dt.getTime())) return null;
    return dt.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  };
  const generated = fmt(createdAt) ?? fmt(updatedAt);
  const updated = fmt(updatedAt);
  const items: { label: string; value: string }[] = [];
  if (subject) items.push({ label: "Subject", value: subject });
  if (difficulty) items.push({ label: "Difficulty", value: difficulty });
  items.push({ label: "Read", value: `~${readingMinutes} min` });
  items.push({ label: "Revise", value: `~${revisionMinutes} min` });
  items.push({ label: "Words", value: wordCount.toLocaleString() });
  if (generated) items.push({ label: "Generated", value: generated });
  if (updated && updated !== generated) items.push({ label: "Updated", value: updated });
  items.push({ label: "Progress", value: `${progress}%` });

  return (
    <dl
      aria-label="Note details"
      className="mb-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-2 rounded-2xl border border-border/60 bg-card/60 px-4 py-3 text-xs print:hidden"
    >
      {items.map((it) => (
        <div key={it.label} className="min-w-0">
          <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">{it.label}</dt>
          <dd className="font-medium text-foreground truncate">{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function AutoSaveBadge({ state, at }: { state: "idle" | "saving" | "saved"; at: Date | null }) {
  // Re-render every 30s so the relative timestamp stays fresh.
  const [, tick] = useState(0);
  useEffect(() => {
    if (state !== "saved" || !at) return;
    const id = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(id);
  }, [state, at]);

  if (state === "saving")
    return (
      <span className="flex items-center gap-1">
        <Loader2 className="size-3 animate-spin" /> Saving…
      </span>
    );
  if (state === "saved") {
    const label = at ? `Saved ${relativeSaveTime(at)}` : "Saved";
    return (
      <span className="flex items-center gap-1 text-success">
        <Save className="size-3" /> {label}
      </span>
    );
  }
  return <span>Draft</span>;
}

function relativeSaveTime(d: Date): string {
  const s = Math.max(0, Math.round((Date.now() - d.getTime()) / 1000));
  if (s < 10) return "just now";
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m === 1) return "1 minute ago";
  if (m < 60) return `${m} minutes ago`;
  const h = Math.round(m / 60);
  if (h === 1) return "1 hour ago";
  if (h < 24) return `${h} hours ago`;
  const days = Math.round(h / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

function GeneratorPanel(props: {
  topic: string;
  setTopic: (s: string) => void;
  format: NoteFormat;
  setFormat: (f: NoteFormat) => void;
  uploads: UploadItem[];
  setUploads: React.Dispatch<React.SetStateAction<UploadItem[]>>;
  handleFiles: (f: FileList | File[]) => void;
  removeUpload: (id: string) => void;
  generating: boolean;
  onGenerate: () => void;
}) {
  const {
    topic,
    setTopic,
    format,
    setFormat,
    uploads,
    handleFiles,
    removeUpload,
    generating,
    onGenerate,
  } = props;
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <label htmlFor="notes-topic" className="block text-sm font-medium text-foreground">
          What should I write about?
        </label>
        <textarea
          id="notes-topic"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          rows={2}
          placeholder="e.g. Newton's laws of motion for Class 11…"
          className="w-full px-4 py-3 bg-card border border-border rounded-2xl text-[15px] leading-relaxed focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent resize-none placeholder:text-muted-foreground/70"
        />
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`rounded-2xl border border-dashed p-6 text-center transition-colors ${
          drag ? "border-foreground bg-muted/40" : "border-border bg-transparent hover:bg-muted/20"
        }`}
      >
        <Upload className="size-5 text-muted-foreground mx-auto mb-2" />
        <p className="text-sm text-foreground">
          Drop files or{" "}
          <button
            onClick={() => inputRef.current?.click()}
            className="font-medium underline underline-offset-2"
          >
            browse
          </button>
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          PDF, DOCX, PPT, TXT, image · up to {MAX_MB} MB
        </p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPTED}
          hidden
          onChange={(e) => e.target.files && handleFiles(e.target.files)}
        />
      </div>

      {uploads.length > 0 && (
        <ul className="divide-y divide-border/60">
          {uploads.map((u) => {
            const Icon = fileIcon(u.file.name);
            return (
              <li key={u.id} className="flex items-center gap-3 py-2.5">
                <Icon className="size-4 text-muted-foreground shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm truncate">{u.file.name}</p>
                  <p className="text-xs text-muted-foreground">{formatBytes(u.file.size)}</p>
                  {u.status === "uploading" && (
                    <div className="h-0.5 bg-muted rounded-full mt-1 overflow-hidden">
                      <div
                        className="h-full bg-foreground transition-all"
                        style={{ width: `${u.progress}%` }}
                      />
                    </div>
                  )}
                </div>
                <button
                  onClick={() => removeUpload(u.id)}
                  className="p-1.5 hover:bg-muted rounded-lg"
                  aria-label="Remove file"
                >
                  <X className="size-3.5 text-muted-foreground" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex items-center gap-3 pt-1">
        <PrimaryAction
          onClick={onGenerate}
          loading={generating}
          size="lg"
          icon={<Sparkles className="size-4" />}
        >
          {generating ? "Generating…" : "Generate notes"}
        </PrimaryAction>
        <span className="text-xs text-muted-foreground">
          {FORMATS.find((f) => f.id === format)?.label}
        </span>
      </div>

      <Disclosure label="Advanced" hint="Format, length, tone">
        <div className="pt-1">
          <div className="text-xs text-muted-foreground mb-3">Note format</div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {FORMATS.map((f) => (
              <button
                key={f.id}
                onClick={() => setFormat(f.id)}
                className={`p-3 rounded-xl border text-left transition-colors ${
                  format === f.id
                    ? "border-foreground bg-muted/50"
                    : "border-border/60 bg-transparent hover:bg-muted/30"
                }`}
              >
                <div className="text-sm font-medium text-foreground">{f.label}</div>
                <div className="text-xs text-muted-foreground mt-0.5 truncate">{f.desc}</div>
              </button>
            ))}
          </div>
        </div>
      </Disclosure>
    </div>
  );
}
