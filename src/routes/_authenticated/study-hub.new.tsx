import { createFileRoute, useNavigate, useRouter, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  ArrowLeft, ArrowRight, BookOpen, FileText, GraduationCap, Image as ImageIcon,
  Layers, Sparkles, Target, Upload, Wand2, X,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageShell, PageHeader, Section } from "@/components/ui/page-primitives";
import { createStudyHub, slugifyHub, type StudyHubSourceFile, type StudyHubSourceType } from "@/lib/study-hubs";
import { detectSubject, type Difficulty } from "@/lib/learning-context";

export const Route = createFileRoute("/_authenticated/study-hub/new")({
  head: () => ({
    meta: [
      { title: "Start a Chapter — Study Hub" },
      { name: "description", content: "Create a new AI-guided learning workspace from a PDF, topic, book, exam, or image." },
    ],
  }),
  errorComponent: ({ error, reset }) => {
    const router = useRouter();
    return (
      <AppShell>
        <div className="p-8"><Card className="p-6">
          <h2 className="text-lg font-semibold">Couldn't open the intake</h2>
          <p className="text-sm text-muted-foreground mt-2">{error.message}</p>
          <Button className="mt-4" onClick={() => { reset(); router.invalidate(); }}>Try again</Button>
        </Card></div>
      </AppShell>
    );
  },
  notFoundComponent: () => (<AppShell><div className="p-8">Not found.</div></AppShell>),
  component: StudyHubIntake,
});

type Mode = StudyHubSourceType;

const MODES: { id: Mode; label: string; blurb: string; icon: React.ComponentType<{ className?: string }>; available: boolean }[] = [
  { id: "topic", label: "Chapter or Topic", blurb: "Type any topic you want to master.", icon: Sparkles, available: true },
  { id: "pdf",   label: "Upload PDF",       blurb: "Turn a chapter PDF into a workspace.", icon: FileText, available: true },
  { id: "book",  label: "Book + Chapter",   blurb: "Pick a book and chapter you're studying.", icon: BookOpen, available: true },
  { id: "exam",  label: "Exam Preparation", blurb: "Choose an exam, subject, and topic.", icon: GraduationCap, available: true },
  { id: "image", label: "Upload Images",    blurb: "Photograph textbook pages or notes.", icon: ImageIcon, available: true },
  { id: "import",label: "Import Notes",     blurb: "From existing notes or flashcards.", icon: Layers, available: false },
];

function StudyHubIntake() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("topic");

  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [chapter, setChapter] = useState("");
  const [book, setBook] = useState("");
  const [exam, setExam] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty | "">("");
  const [estimatedMin, setEstimatedMin] = useState<string>("");
  const [files, setFiles] = useState<StudyHubSourceFile[]>([]);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canCreate = useMemo(() => {
    if (creating) return false;
    if (mode === "topic")  return title.trim().length > 1;
    if (mode === "pdf")    return files.length > 0 || title.trim().length > 1;
    if (mode === "image")  return files.length > 0 || title.trim().length > 1;
    if (mode === "book")   return (book.trim() && chapter.trim()) || title.trim().length > 1;
    if (mode === "exam")   return (exam.trim() && subject.trim() && title.trim().length > 1);
    return false;
  }, [mode, title, files, book, chapter, exam, subject, creating]);

  function handleFiles(list: FileList | null) {
    if (!list) return;
    const next: StudyHubSourceFile[] = Array.from(list).map((f) => ({
      id: `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: f.name,
      mimeType: f.type,
      size: f.size,
    }));
    setFiles((prev) => [...prev, ...next]);
    if (!title.trim() && next[0]) {
      setTitle(next[0].name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
    }
  }

  function resolvedTitle() {
    if (title.trim()) return title.trim();
    if (mode === "book") return `${book} — ${chapter}`.trim();
    if (mode === "exam") return `${exam}: ${subject} — ${title || chapter}`.trim();
    if (files[0]) return files[0].name.replace(/\.[^.]+$/, "");
    return "";
  }

  function handleCreate() {
    setError(null);
    setCreating(true);
    try {
      const finalTitle = resolvedTitle();
      if (!finalTitle) throw new Error("Give this chapter a title.");
      const detectedSubject = subject.trim() || detectSubject(finalTitle) || detectSubject(chapter) || undefined;
      const hub = createStudyHub({
        title: finalTitle,
        subject: detectedSubject,
        exam: exam.trim() || undefined,
        chapter: chapter.trim() || undefined,
        book: book.trim() || undefined,
        sourceType: mode,
        sources: files.length > 0 ? files : undefined,
        difficulty: (difficulty || undefined) as Difficulty | undefined,
        estimatedStudyTime: estimatedMin ? Number(estimatedMin) : undefined,
      });
      // Route directly into Explore — never make the student pick a stage.
      navigate({
        to: "/study-hub/$topic",
        params: { topic: slugifyHub(hub.title) === hub.id ? hub.id : hub.id },
        search: { stage: "explore" },
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't create the hub");
      setCreating(false);
    }
  }

  return (
    <AppShell>
      <PageCanvas>
      <PageShell>
        <div className="mb-4">
          <Link to="/study-hub"><Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4 mr-1" />Study Hub</Button></Link>
        </div>

        <PageHeader
          eyebrow="New workspace"
          title="Start a Chapter"
          subtitle="Pick where you're starting from — Anusandhan will build the workspace, then guide you from understanding to mastery."
        />

        <Section>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {MODES.map((m) => {
              const Icon = m.icon;
              const active = m.id === mode;
              const disabled = !m.available;
              return (
                <button
                  key={m.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => setMode(m.id)}
                  className={`text-left rounded-2xl border p-4 transition-all ${
                    active ? "border-primary ring-2 ring-primary/30 bg-primary/5"
                    : disabled ? "opacity-50 cursor-not-allowed border-border/60"
                    : "border-border/60 hover:border-primary/50 hover:bg-muted"
                  }`}
                  aria-pressed={active}
                >
                  <div className="flex items-center gap-2">
                    <div className={`grid size-9 place-items-center rounded-xl ${active ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="font-semibold">{m.label}</div>
                    {disabled && <Badge variant="secondary" className="ml-auto text-[10px]">Soon</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">{m.blurb}</p>
                </button>
              );
            })}
          </div>
        </Section>

        <Section>
          <Card className="p-6 space-y-5">
            {mode === "topic" && (
              <Field label="What do you want to master?" hint="e.g. Chemical Bonding, Kinematics, Photosynthesis">
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Type a chapter or topic…" autoFocus />
              </Field>
            )}

            {mode === "pdf" && (
              <>
                <FileDrop
                  accept="application/pdf"
                  icon={FileText}
                  label="Drop a PDF or click to upload"
                  hint="Your chapter PDF stays in this workspace — Anusandhan will lazily read it as you enter each stage."
                  onFiles={handleFiles}
                />
                <FileList files={files} onRemove={(id) => setFiles((f) => f.filter((x) => x.id !== id))} />
                <Field label="Chapter title" hint="We'll rename it later if you prefer.">
                  <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Auto-filled from your PDF…" />
                </Field>
              </>
            )}

            {mode === "image" && (
              <>
                <FileDrop
                  accept="image/*"
                  multiple
                  icon={ImageIcon}
                  label="Add photos of your textbook pages or notes"
                  hint="Upload as many as you like — we'll OCR them when you open the Learn stage."
                  onFiles={handleFiles}
                />
                <FileList files={files} onRemove={(id) => setFiles((f) => f.filter((x) => x.id !== id))} />
                <Field label="Chapter title">
                  <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Trigonometry — Ch. 8" />
                </Field>
              </>
            )}

            {mode === "book" && (
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Book"><Input value={book} onChange={(e) => setBook(e.target.value)} placeholder="e.g. NCERT Class 11 Chemistry" /></Field>
                <Field label="Chapter"><Input value={chapter} onChange={(e) => setChapter(e.target.value)} placeholder="e.g. Chapter 4 — Chemical Bonding" /></Field>
                <Field label="Subject (optional)"><Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Chemistry" /></Field>
                <Field label="Workspace title"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Auto-derived if left blank" /></Field>
              </div>
            )}

            {mode === "exam" && (
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Exam"><Input value={exam} onChange={(e) => setExam(e.target.value)} placeholder="e.g. JEE Main, NEET, UPSC" /></Field>
                <Field label="Subject"><Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Physics" /></Field>
                <Field label="Topic"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Rotational Motion" /></Field>
                <Field label="Chapter (optional)"><Input value={chapter} onChange={(e) => setChapter(e.target.value)} placeholder="Ch. 7" /></Field>
              </div>
            )}

            {/* Shared meta */}
            <div className="grid gap-4 md:grid-cols-3 pt-2 border-t border-border/60">
              <Field label="Difficulty">
                <div className="flex gap-2">
                  {(["easy", "medium", "hard"] as Difficulty[]).map((d) => (
                    <Button
                      key={d}
                      type="button"
                      variant={difficulty === d ? "default" : "outline"}
                      size="sm"
                      onClick={() => setDifficulty(difficulty === d ? "" : d)}
                    >
                      {d}
                    </Button>
                  ))}
                </div>
              </Field>
              <Field label="Estimated study time (minutes)">
                <Input inputMode="numeric" value={estimatedMin} onChange={(e) => setEstimatedMin(e.target.value.replace(/[^0-9]/g, ""))} placeholder="e.g. 90" />
              </Field>
              <div className="text-xs text-muted-foreground self-end pb-1">
                Nothing is generated yet — quizzes, notes, and mind maps stay lazy until you enter each stage.
              </div>
            </div>

            {error && <div className="text-sm text-destructive">{error}</div>}

            <div className="flex items-center justify-between pt-2">
              <div className="text-xs text-muted-foreground">
                {resolvedTitle() ? <>You'll create <span className="font-medium text-foreground">{resolvedTitle()}</span></> : "Fill in the essentials above."}
              </div>
              <Button size="lg" onClick={handleCreate} disabled={!canCreate}>
                {creating ? "Creating workspace…" : "Create workspace"}
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </Card>
        </Section>

        <Section>
          <div className="text-xs text-muted-foreground flex items-center gap-2">
            <Target className="w-3.5 h-3.5" />
            Every workspace is fully connected — anything you generate later in Notes, Quiz, Flashcards, or Mind Maps automatically appears in this hub's Archive.
          </div>
        </Section>
      </PageShell>
          </PageCanvas>
    </AppShell>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-sm">{label}</Label>
      {children}
      {hint && <div className="text-[11px] text-muted-foreground">{hint}</div>}
    </div>
  );
}

function FileDrop({
  accept, multiple, icon: Icon, label, hint, onFiles,
}: {
  accept: string; multiple?: boolean; icon: any; label: string; hint?: string;
  onFiles: (list: FileList | null) => void;
}) {
  return (
    <label className="block cursor-pointer">
      <input
        type="file"
        accept={accept}
        multiple={multiple}
        className="sr-only"
        onChange={(e) => onFiles(e.target.files)}
      />
      <div
        className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border/70 bg-muted/30 py-10 text-center hover:border-primary/50 hover:bg-muted/50 transition-colors"
        onDragOver={(e) => { e.preventDefault(); }}
        onDrop={(e) => { e.preventDefault(); onFiles(e.dataTransfer.files); }}
      >
        <div className="grid size-12 place-items-center rounded-xl bg-primary/10 text-primary mb-3">
          <Upload className="w-5 h-5" />
        </div>
        <div className="font-semibold text-foreground">{label}</div>
        {hint && <div className="text-xs text-muted-foreground mt-1 max-w-md px-4">{hint}</div>}
        <div className="mt-3 inline-flex items-center gap-2 text-xs text-primary font-medium"><Icon className="w-3.5 h-3.5" />Choose files</div>
      </div>
    </label>
  );
}

function FileList({ files, onRemove }: { files: StudyHubSourceFile[]; onRemove: (id: string) => void }) {
  if (files.length === 0) return null;
  return (
    <ul className="space-y-1">
      {files.map((f) => (
        <li key={f.id} className="flex items-center justify-between rounded-lg border border-border/60 px-3 py-2 text-sm">
          <div className="min-w-0 flex items-center gap-2">
            <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
            <span className="truncate">{f.name}</span>
            {typeof f.size === "number" && (
              <span className="text-xs text-muted-foreground shrink-0">{formatSize(f.size)}</span>
            )}
          </div>
          <Button variant="ghost" size="sm" onClick={() => onRemove(f.id)}><X className="w-4 h-4" /></Button>
        </li>
      ))}
    </ul>
  );
}

function formatSize(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}
