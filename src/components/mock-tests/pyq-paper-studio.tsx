// PYQ Paper Studio — MVP
// Upload/paste a Previous Year Question paper → AI extracts "Exam DNA" →
// user generates an original mock test that mimics the paper's fingerprint.
// The generated MockTest is handed to the existing mock-test shell for
// preflight/runner/results.

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft, Upload, FileText, ImageIcon, Sparkles, Wand2, Loader2, X,
  Gauge, Layers, Target, Timer, Brain, TrendingUp, Check, Shield, Flame, Scale,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import {
  generateMockTest as buildScaffold, hydrateQuestionFromAI,
  type MockTest, type QType, type ExamType,
} from "@/lib/mock-tests";

type Props = {
  onCancel: () => void;
  onCreated: (test: MockTest) => void;
};

type UploadItem = { file: File; id: string };
type Dna = Record<string, unknown> | null;

type Stage = "upload" | "analyzing" | "review" | "generating";

// Approved palette only: blue, emerald, amber, rose, slate.
const TYPE_COLORS: Record<string, string> = {
  mcq_single: "from-blue-500 to-sky-500",
  mcq_multi: "from-blue-600 to-indigo-500",
  true_false: "from-emerald-500 to-teal-500",
  assertion_reason: "from-amber-500 to-orange-500",
  numerical: "from-rose-500 to-red-500",
  match: "from-sky-500 to-cyan-500",
  case_study: "from-indigo-500 to-blue-500",
  passage: "from-rose-500 to-amber-500",
  short: "from-slate-500 to-slate-400",
  long: "from-slate-600 to-slate-500",
  fill_blank: "from-emerald-500 to-green-500",
  one_word: "from-amber-500 to-yellow-500",
};

export function PyqPaperStudio({ onCancel, onCreated }: Props) {
  const { user } = useAuth();
  const [stage, setStage] = useState<Stage>("upload");
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [pastedText, setPastedText] = useState("");
  const [examHint, setExamHint] = useState("");
  const [dna, setDna] = useState<Dna>(null);

  // Generation options
  const [similarity, setSimilarity] = useState(80);
  const [difficultyShift, setDifficultyShift] = useState<"easier" | "same" | "harder">("same");
  const [count, setCount] = useState<number | null>(null);
  const [duration, setDuration] = useState<number | null>(null);

  const canAnalyze = uploads.length > 0 || pastedText.trim().length > 30;

  function addFiles(files: FileList | null) {
    if (!files) return;
    const next: UploadItem[] = [];
    for (const f of Array.from(files)) {
      if (f.size > 20 * 1024 * 1024) { toast.error(`${f.name} exceeds 20MB`); continue; }
      next.push({ file: f, id: crypto.randomUUID() });
    }
    setUploads((cur) => [...cur, ...next].slice(0, 6));
  }

  async function uploadToBucket(): Promise<
    { bucket: string; path: string; name: string; mimeType: string }[]
  > {
    if (!user || uploads.length === 0) return [];
    const refs: { bucket: string; path: string; name: string; mimeType: string }[] = [];
    for (const u of uploads) {
      const safe = u.file.name.replace(/[^\w.\-]+/g, "_");
      const path = `${user.id}/pyq-${Date.now()}-${safe}`;
      const { error } = await supabase.storage.from("tutor-uploads").upload(path, u.file);
      if (error) { toast.error(`Failed to upload ${u.file.name}`); continue; }
      refs.push({
        bucket: "tutor-uploads",
        path,
        name: u.file.name,
        mimeType: u.file.type || "application/octet-stream",
      });
    }
    return refs;
  }

  async function runAnalysis() {
    if (!canAnalyze) return toast.error("Upload a paper or paste text first.");
    setStage("analyzing");
    const tid = toast.loading("Reading the paper…");
    try {
      const attachments = await uploadToBucket();
      const { analyzePyqPaper } = await import("@/lib/ai.functions");
      const res: { dna?: Record<string, unknown> } = await analyzePyqPaper({
        data: {
          attachments: attachments.length ? attachments : undefined,
          pastedText: pastedText.trim() || undefined,
          topic: examHint.trim() || undefined,
        },
      }) as { dna?: Record<string, unknown> };
      const gotDna = res?.dna;
      if (!gotDna || typeof gotDna !== "object") throw new Error("Analysis failed");
      setDna(gotDna);
      const total = (gotDna as { totalQuestions?: number }).totalQuestions;
      const dur = (gotDna as { durationMinutes?: number }).durationMinutes;
      setCount(typeof total === "number" ? total : 30);
      setDuration(typeof dur === "number" ? dur : 60);
      setStage("review");
      toast.success("Exam DNA ready", { id: tid });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Analysis failed", { id: tid });
      setStage("upload");
    }
  }

  async function runGeneration() {
    if (!dna) return;
    setStage("generating");
    const tid = toast.loading("Generating original mock test…");
    try {
      const totalQuestions = Math.max(5, Math.min(150, count ?? 30));
      const durationMinutes = Math.max(5, Math.min(360, duration ?? 60));
      const { generatePyqMock } = await import("@/lib/ai.functions");
      const res: { questions?: Array<Record<string, unknown>>; title?: string } = await generatePyqMock({
        data: {
          dna,
          totalQuestions,
          durationMinutes,
          similarity,
          difficultyShift,
        },
      }) as { questions?: Array<Record<string, unknown>>; title?: string };

      const aiQs = Array.isArray(res?.questions) ? res!.questions! : [];
      if (!aiQs.length) throw new Error("AI didn't return any questions");

      const dnaExam = String((dna as { examName?: unknown }).examName ?? "PYQ Paper");
      const subject = String((dna as { subject?: unknown }).subject ?? "General");
      const primaryType = inferPrimaryType(dna);
      const scaffold = buildScaffold({
        title: `${dnaExam} — AI Mock`,
        exam: "custom" as ExamType,
        source: "pdf",
        sourceLabel: dnaExam,
        subject,
        chapters: undefined,
        language: "English",
        mode: "exam",
        difficulty: "mixed",
        count: aiQs.length,
        durationMinutes,
        marksPerQuestion: pickMarks(dna),
        negativeMarking: pickNegative(dna),
        randomizeQuestions: true,
        randomizeOptions: true,
        types: [primaryType],
        scheduledAt: null,
      });

      const hydrated: typeof scaffold.questions = [];
      for (let i = 0; i < scaffold.questions.length && i < aiQs.length; i++) {
        const h = hydrateQuestionFromAI(scaffold.questions[i], aiQs[i]);
        if (h) hydrated.push(h);
      }
      if (!hydrated.length) throw new Error("AI response wasn't usable");

      scaffold.questions = hydrated;
      scaffold.sections = [{
        id: crypto.randomUUID(),
        name: "Full Paper",
        questionIds: hydrated.map((q) => q.id),
      }];
      if (typeof res?.title === "string" && res.title.trim()) scaffold.title = res.title.trim();

      toast.success("Mock test ready", { id: tid });
      onCreated(scaffold);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Generation failed", { id: tid });
      setStage("review");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button aria-label="Back" onClick={onCancel} className="p-2 rounded-lg hover:bg-muted">
          <ArrowLeft className="size-4" />
        </button>
        <div className="flex-1 min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground flex items-center gap-1.5">
            <Sparkles className="size-3.5 text-indigo-500" /> PYQ Studio
          </div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            Turn a previous year paper into unlimited mocks
          </h1>
        </div>
      </div>

      {stage === "upload" && (
        <UploadStage
          uploads={uploads}
          setUploads={setUploads}
          onAdd={addFiles}
          pastedText={pastedText}
          setPastedText={setPastedText}
          examHint={examHint}
          setExamHint={setExamHint}
          canAnalyze={canAnalyze}
          onAnalyze={runAnalysis}
        />
      )}
      {stage === "analyzing" && <AnalyzingStage hint={examHint} />}
      {(stage === "review" || stage === "generating") && dna && (
        <ReviewStage
          dna={dna}
          similarity={similarity}
          setSimilarity={setSimilarity}
          difficultyShift={difficultyShift}
          setDifficultyShift={setDifficultyShift}
          count={count ?? 30}
          setCount={setCount}
          duration={duration ?? 60}
          setDuration={setDuration}
          onBack={() => setStage("upload")}
          onGenerate={runGeneration}
          generating={stage === "generating"}
        />
      )}
    </div>
  );
}

/* ------------------------------ Upload ------------------------------ */

function UploadStage({
  uploads, setUploads, onAdd, pastedText, setPastedText,
  examHint, setExamHint, canAnalyze, onAnalyze,
}: {
  uploads: UploadItem[];
  setUploads: React.Dispatch<React.SetStateAction<UploadItem[]>>;
  onAdd: (f: FileList | null) => void;
  pastedText: string;
  setPastedText: (v: string) => void;
  examHint: string;
  setExamHint: (v: string) => void;
  canAnalyze: boolean;
  onAnalyze: () => void;
}) {
  return (
    <div className="grid lg:grid-cols-[1.2fr_1fr] gap-4">
      <div className="p-6 rounded-3xl border border-border bg-card space-y-4">
        <div>
          <h2 className="font-heading font-semibold">Upload the paper</h2>
          <p className="text-sm text-muted-foreground mt-1">
            PDF, image scans, or DOCX. Add up to 6 files (20MB each).
          </p>
        </div>

        <label className="block border-2 border-dashed border-border rounded-2xl p-8 text-center cursor-pointer hover:border-indigo-400 dark:hover:border-indigo-500 transition">
          <input
            type="file"
            multiple
            accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.txt"
            className="hidden"
            onChange={(e) => onAdd(e.target.files)}
          />
          <Upload className="size-6 mx-auto text-muted-foreground" />
          <div className="mt-2 text-sm font-medium">Drop files or click to browse</div>
          <div className="text-xs text-muted-foreground mt-1">PDF · Images · DOCX · TXT</div>
        </label>

        {uploads.length > 0 && (
          <ul className="space-y-2">
            {uploads.map((u) => (
              <li key={u.id} className="flex items-center justify-between gap-3 p-3 rounded-xl border border-border">
                <div className="flex items-center gap-3 min-w-0">
                  {u.file.type.startsWith("image/")
                    ? <ImageIcon className="size-4 text-muted-foreground shrink-0" />
                    : <FileText className="size-4 text-muted-foreground shrink-0" />}
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{u.file.name}</div>
                    <div className="text-xs text-muted-foreground">{formatSize(u.file.size)}</div>
                  </div>
                </div>
                <button
                  onClick={() => setUploads((cur) => cur.filter((x) => x.id !== u.id))}
                  className="p-1.5 rounded-md hover:bg-muted"
                  aria-label="Remove"
                >
                  <X className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="pt-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Or paste paper text</label>
          <textarea
            value={pastedText}
            onChange={(e) => setPastedText(e.target.value)}
            rows={6}
            placeholder="Paste the full question paper text here…"
            className="mt-1.5 w-full rounded-xl border border-border bg-background p-3 text-sm"
          />
        </div>
      </div>

      <div className="p-6 rounded-3xl border border-border bg-card space-y-4">
        <div>
          <h2 className="font-heading font-semibold">Give Raman a hint</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Optional — helps analysis when the exam name isn't visible on the paper.
          </p>
        </div>
        <input
          value={examHint}
          onChange={(e) => setExamHint(e.target.value)}
          placeholder="e.g. JEE Main 2023 · UPSC Prelims Paper I · CBSE Class 10 Science"
          className="w-full rounded-xl border border-border bg-background p-3 text-sm"
        />

        <div className="rounded-2xl border border-indigo-200/50 dark:border-indigo-900/60 bg-indigo-50/60 dark:bg-indigo-950/30 p-4 text-sm text-indigo-900 dark:text-indigo-200">
          <div className="font-semibold flex items-center gap-1.5"><Brain className="size-4" /> What Raman will extract</div>
          <ul className="mt-2 space-y-1 text-xs leading-relaxed">
            <li>• Exam structure, sections, marks, duration</li>
            <li>• Question-type mix and difficulty distribution</li>
            <li>• Topic weightage and frequently tested concepts</li>
            <li>• Examiner style and language complexity</li>
          </ul>
        </div>

        <button
          disabled={!canAnalyze}
          onClick={onAnalyze}
          className="w-full inline-flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white px-4 py-3 rounded-xl font-semibold transition"
        >
          <Wand2 className="size-4" /> Analyze paper
        </button>
      </div>
    </div>
  );
}

/* ------------------------------ Review ------------------------------ */

function ReviewStage({
  dna, similarity, setSimilarity, difficultyShift, setDifficultyShift,
  count, setCount, duration, setDuration, onBack, onGenerate, generating,
}: {
  dna: Record<string, unknown>;
  similarity: number; setSimilarity: (n: number) => void;
  difficultyShift: "easier" | "same" | "harder"; setDifficultyShift: (v: "easier" | "same" | "harder") => void;
  count: number; setCount: (n: number | null) => void;
  duration: number; setDuration: (n: number | null) => void;
  onBack: () => void; onGenerate: () => void; generating: boolean;
}) {
  const meta = useMemo(() => ({
    examName: String(dna.examName ?? "Unknown Paper"),
    subject: String(dna.subject ?? "—"),
    year: String(dna.year ?? "—"),
    totalQuestions: (dna as { totalQuestions?: number }).totalQuestions,
    totalMarks: (dna as { totalMarks?: number }).totalMarks,
    durationMinutes: (dna as { durationMinutes?: number }).durationMinutes,
    confidence: Number((dna as { confidenceScore?: number }).confidenceScore ?? 0),
    style: String((dna as { examinerStyle?: string }).examinerStyle ?? ""),
    notes: Array.isArray(dna.notes) ? (dna.notes as string[]) : [],
  }), [dna]);

  const typeDist = Array.isArray(dna.questionTypeDistribution)
    ? (dna.questionTypeDistribution as Array<{ type?: string; percent?: number }>)
        .filter((x) => x?.type)
        .sort((a, b) => (b.percent ?? 0) - (a.percent ?? 0))
    : [];
  const diff = (dna.difficultyDistribution ?? {}) as { easy?: number; medium?: number; hard?: number };
  const topics = Array.isArray(dna.topicDistribution)
    ? (dna.topicDistribution as Array<{ topic?: string; weightage?: number; count?: number }>)
        .filter((t) => t?.topic)
        .sort((a, b) => (b.weightage ?? b.count ?? 0) - (a.weightage ?? a.count ?? 0))
        .slice(0, 10)
    : [];
  const frequent = Array.isArray(dna.frequentConcepts) ? (dna.frequentConcepts as string[]).slice(0, 8) : [];

  return (
    <div className="space-y-4">
      {/* Header card */}
      <section className="rounded-3xl border border-slate-800/60 bg-slate-950 text-slate-100 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400 flex items-center gap-1.5">
              <Sparkles className="size-3.5 text-indigo-300" /> Exam DNA
            </div>
            <h2 className="font-heading text-2xl font-semibold mt-2">{meta.examName}</h2>
            <div className="text-sm text-slate-400 mt-1">
              {meta.subject}{meta.year !== "—" ? ` · ${meta.year}` : ""}
            </div>
          </div>
          <ConfidenceBadge value={meta.confidence} />
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6">
          <MetricTile icon={Layers} label="Questions" value={meta.totalQuestions ?? "—"} />
          <MetricTile icon={Target} label="Total marks" value={meta.totalMarks ?? "—"} />
          <MetricTile icon={Timer} label="Duration" value={meta.durationMinutes ? `${meta.durationMinutes} min` : "—"} />
          <MetricTile icon={Gauge} label="AI confidence" value={`${Math.round(meta.confidence)}%`} />
        </div>

        {meta.style && (
          <p className="text-sm text-slate-300 mt-5 leading-relaxed border-t border-slate-800/70 pt-4">
            <span className="font-semibold text-slate-100">Examiner style — </span>{meta.style}
          </p>
        )}
      </section>

      {/* Distributions */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="p-6 rounded-3xl border border-border bg-card">
          <h3 className="font-heading font-semibold flex items-center gap-2">
            <TrendingUp className="size-4 text-indigo-500" /> Question types
          </h3>
          <div className="mt-4 space-y-2.5">
            {typeDist.length === 0 && <EmptyLine>No type breakdown available.</EmptyLine>}
            {typeDist.map((t) => {
              const pct = Math.max(0, Math.min(100, t.percent ?? 0));
              const color = TYPE_COLORS[t.type ?? ""] || "from-slate-400 to-slate-500";
              return (
                <div key={t.type}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium">{prettyType(t.type ?? "")}</span>
                    <span className="tabular-nums text-muted-foreground">{Math.round(pct)}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-muted overflow-hidden">
                    <div className={`h-full bg-gradient-to-r ${color}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="p-6 rounded-3xl border border-border bg-card">
          <h3 className="font-heading font-semibold flex items-center gap-2">
            <Gauge className="size-4 text-indigo-500" /> Difficulty mix
          </h3>
          <div className="mt-4 grid grid-cols-3 gap-3">
            <DiffTile label="Easy" value={diff.easy ?? 0} tone="emerald" />
            <DiffTile label="Medium" value={diff.medium ?? 0} tone="amber" />
            <DiffTile label="Hard" value={diff.hard ?? 0} tone="rose" />
          </div>

          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mt-6">Frequently tested</h4>
          <div className="mt-2 flex flex-wrap gap-2">
            {frequent.length === 0 && <EmptyLine>No recurring concepts detected.</EmptyLine>}
            {frequent.map((c) => (
              <span key={c} className="text-xs px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60">
                {c}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Topics */}
      <div className="p-6 rounded-3xl border border-border bg-card">
        <h3 className="font-heading font-semibold flex items-center gap-2">
          <Layers className="size-4 text-indigo-500" /> Topic weightage
        </h3>
        <div className="mt-4 space-y-2.5">
          {topics.length === 0 && <EmptyLine>No topic breakdown available.</EmptyLine>}
          {topics.map((t) => {
            const pct = Math.max(0, Math.min(100, t.weightage ?? (t.count ? t.count * 3 : 0)));
            return (
              <div key={t.topic}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium">{t.topic}</span>
                  <span className="tabular-nums text-muted-foreground">{Math.round(pct)}%</span>
                </div>
                <div className="h-2 rounded-full bg-muted overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-indigo-500 to-purple-500" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Generation controls */}
      <div className="p-6 rounded-3xl border border-indigo-200/60 dark:border-indigo-900/60 bg-gradient-to-br from-indigo-50/60 to-purple-50/40 dark:from-indigo-950/40 dark:to-purple-950/30">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="min-w-0">
            <h3 className="font-heading font-semibold">Generate your original mock</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Raman invents brand-new questions matching this paper's DNA — nothing is copied.
            </p>
          </div>
          <div className="text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 inline-flex items-center gap-1.5">
            <Shield className="size-3" /> 100% original
          </div>
        </div>

        {/* Presets */}
        <div className="mt-5">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Style preset</div>
          <div className="grid sm:grid-cols-3 gap-2">
            <PresetChip
              icon={Scale}
              label="Faithful"
              hint="Mirrors the paper closely"
              active={similarity >= 90 && difficultyShift === "same"}
              onClick={() => { setSimilarity(95); setDifficultyShift("same"); }}
            />
            <PresetChip
              icon={Sparkles}
              label="Balanced"
              hint="Same feel, fresh angles"
              active={similarity >= 70 && similarity < 90 && difficultyShift === "same"}
              onClick={() => { setSimilarity(80); setDifficultyShift("same"); }}
            />
            <PresetChip
              icon={Flame}
              label="Challenge"
              hint="Harder twist for stretch practice"
              active={difficultyShift === "harder"}
              onClick={() => { setSimilarity(70); setDifficultyShift("harder"); }}
            />
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-4 mt-5">
          <Field label="Questions">
            <input
              type="number" min={5} max={150}
              value={count}
              onChange={(e) => setCount(Number(e.target.value) || null)}
              className="w-full rounded-xl border border-border bg-background p-2.5 text-sm tabular-nums"
            />
          </Field>
          <Field label="Duration (min)">
            <input
              type="number" min={5} max={360}
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value) || null)}
              className="w-full rounded-xl border border-border bg-background p-2.5 text-sm tabular-nums"
            />
          </Field>
          <Field label={`Similarity to reference — ${similarity}%`}>
            <input
              type="range" min={40} max={100} step={5}
              value={similarity}
              onChange={(e) => setSimilarity(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
            <div className="flex justify-between text-[10px] uppercase tracking-wider text-muted-foreground mt-1">
              <span>Fresh angles</span><span>Mirror</span>
            </div>
          </Field>
          <Field label="Difficulty">
            <div className="grid grid-cols-3 gap-2">
              {(["easier", "same", "harder"] as const).map((d) => (
                <button
                  key={d}
                  onClick={() => setDifficultyShift(d)}
                  className={`px-3 py-2 rounded-lg text-sm font-medium border transition ${
                    difficultyShift === d
                      ? "border-indigo-500 bg-indigo-500 text-white shadow-sm"
                      : "border-border hover:border-indigo-400"
                  }`}
                >
                  {d[0].toUpperCase() + d.slice(1)}
                </button>
              ))}
            </div>
          </Field>
        </div>

        {/* Live "what this changes" preview */}
        <div className="mt-5 rounded-2xl border border-border/60 bg-background/60 dark:bg-slate-950/40 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">
            What Raman will do
          </div>
          <ul className="text-sm space-y-1.5">
            <li className="flex gap-2"><span className="text-indigo-500">→</span>
              Produce <b className="tabular-nums">{count}</b> original questions across <b className="tabular-nums">{duration} min</b>.
            </li>
            <li className="flex gap-2"><span className="text-indigo-500">→</span>
              {similarity >= 90 ? "Match sectioning, marks, and phrasing closely."
                : similarity >= 70 ? "Preserve the paper's structure while varying phrasing and framing."
                : "Keep the exam pattern but explore fresh angles and question framings."}
            </li>
            <li className="flex gap-2"><span className="text-indigo-500">→</span>
              {difficultyShift === "harder" ? "Push difficulty a notch higher for stretch practice."
                : difficultyShift === "easier" ? "Ease difficulty slightly for confidence building."
                : "Hold difficulty at the reference paper's level."}
            </li>
          </ul>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 mt-6">
          <button onClick={onBack} className="text-sm font-semibold text-muted-foreground hover:text-foreground">
            ← Change paper
          </button>
          <button
            disabled={generating}
            onClick={onGenerate}
            className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white px-5 py-3 rounded-xl font-semibold shadow-lg shadow-indigo-500/20 transition"
          >
            {generating ? <Loader2 className="size-4 animate-spin" /> : <Wand2 className="size-4" />}
            {generating ? "Generating…" : "Generate mock test"}
          </button>
        </div>
      </div>

      {meta.notes.length > 0 && (
        <div className="p-5 rounded-3xl border border-border bg-card">
          <h3 className="font-heading font-semibold text-sm">What makes this paper distinctive</h3>
          <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
            {meta.notes.map((n, i) => <li key={i}>• {n}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
}

/* ------------------------------ Helpers ------------------------------ */

function AnalyzingStage({ hint }: { hint?: string }) {
  const stages = [
    "Reading document structure",
    "Detecting exam pattern",
    "Mapping topics",
    "Scoring difficulty",
    "Understanding examiner style",
    "Building Exam DNA",
  ];
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setIdx((i) => (i < stages.length - 1 ? i + 1 : i)), 1600);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const pct = Math.round(((idx + 1) / stages.length) * 100);

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Narrated progress header */}
      <section className="rounded-3xl border border-slate-800/60 bg-slate-950 text-slate-100 p-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400 flex items-center gap-1.5">
              <Sparkles className="size-3.5 text-indigo-300" /> Raman is analyzing your paper
            </div>
            <h2 className="font-heading text-xl font-semibold mt-2">
              {hint ? hint : "Building your Exam DNA"}
            </h2>
          </div>
          <div className="text-xs font-semibold tabular-nums text-slate-300 border border-slate-700/60 bg-slate-900/60 rounded-full px-3 py-1.5">
            {pct}%
          </div>
        </div>

        <div className="mt-5 h-1.5 rounded-full bg-slate-800/70 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-fuchsia-500 transition-all duration-700 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>

        <ul className="mt-5 grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
          {stages.map((s, i) => {
            const done = i < idx;
            const active = i === idx;
            return (
              <li key={s} className="flex items-center gap-2.5">
                <span
                  className={`shrink-0 size-5 rounded-full grid place-items-center border transition ${
                    done
                      ? "bg-emerald-500/20 border-emerald-400/60 text-emerald-300"
                      : active
                      ? "bg-indigo-500/20 border-indigo-400/60 text-indigo-200"
                      : "bg-slate-900 border-slate-700 text-slate-500"
                  }`}
                >
                  {done ? <Check className="size-3" /> : active ? <Loader2 className="size-3 animate-spin" /> : <span className="size-1.5 rounded-full bg-slate-600" />}
                </span>
                <span className={done ? "text-slate-400 line-through decoration-slate-600" : active ? "text-slate-100 font-medium" : "text-slate-500"}>
                  {s}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Skeleton preview of the DNA dashboard */}
      <div className="grid lg:grid-cols-2 gap-4" aria-hidden>
        <SkeletonCard title="Question types" rows={5} />
        <SkeletonCard title="Difficulty mix" rows={3} tiles />
      </div>
      <SkeletonCard title="Topic weightage" rows={6} />

      <p className="text-xs text-muted-foreground text-center">
        This usually takes 15–30 seconds. Your dashboard will fill in as each step completes.
      </p>
    </div>
  );
}

function SkeletonCard({ title, rows, tiles = false }: { title: string; rows: number; tiles?: boolean }) {
  return (
    <div className="p-6 rounded-3xl border border-border bg-card">
      <div className="flex items-center gap-2">
        <div className="size-4 rounded bg-muted animate-pulse" />
        <div className="h-4 w-40 rounded bg-muted animate-pulse" />
      </div>
      {tiles ? (
        <div className="mt-4 grid grid-cols-3 gap-3">
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="rounded-xl h-20 bg-muted/70 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i}>
              <div className="flex justify-between mb-1.5">
                <div className="h-3 w-28 rounded bg-muted animate-pulse" />
                <div className="h-3 w-8 rounded bg-muted animate-pulse" />
              </div>
              <div className="h-2 rounded-full bg-muted/70 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-indigo-500/40 to-purple-500/40 animate-pulse"
                  style={{ width: `${80 - i * 10}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function MetricTile({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-800/70 bg-slate-900/60 p-3">
      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        <Icon className="size-3.5" /> {label}
      </div>
      <div className="mt-1.5 text-lg font-semibold tabular-nums">{value}</div>
    </div>
  );
}

function ConfidenceBadge({ value }: { value: number }) {
  const tone = value >= 75 ? "text-emerald-300 border-emerald-500/40 bg-emerald-500/10"
    : value >= 50 ? "text-amber-300 border-amber-500/40 bg-amber-500/10"
    : "text-rose-300 border-rose-500/40 bg-rose-500/10";
  return (
    <div className={`text-xs font-semibold px-3 py-1.5 rounded-full border ${tone}`}>
      {Math.round(value)}% confidence
    </div>
  );
}

function DiffTile({ label, value, tone }: { label: string; value: number; tone: "emerald" | "amber" | "rose" }) {
  const bg = tone === "emerald" ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
    : tone === "amber" ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30"
    : "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30";
  return (
    <div className={`rounded-xl border p-3 text-center ${bg}`}>
      <div className="text-2xl font-semibold tabular-nums">{Math.round(value)}%</div>
      <div className="text-[11px] font-semibold uppercase tracking-wider">{label}</div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">{label}</div>
      {children}
    </label>
  );
}

function EmptyLine({ children }: { children: React.ReactNode }) {
  return <div className="text-xs text-muted-foreground italic">{children}</div>;
}

function PresetChip({
  icon: Icon, label, hint, active, onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  hint: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left rounded-xl border p-3 transition ${
        active
          ? "border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500/40"
          : "border-border bg-background/60 hover:border-indigo-400"
      }`}
    >
      <div className="flex items-center gap-2">
        <Icon className={`size-4 ${active ? "text-indigo-500" : "text-muted-foreground"}`} />
        <span className="text-sm font-semibold">{label}</span>
        {active && <Check className="size-3.5 text-indigo-500 ml-auto" />}
      </div>
      <div className="text-xs text-muted-foreground mt-0.5">{hint}</div>
    </button>
  );
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function prettyType(t: string) {
  const map: Record<string, string> = {
    mcq_single: "Single Correct MCQ",
    mcq_multi: "Multiple Correct MCQ",
    true_false: "True / False",
    assertion_reason: "Assertion & Reason",
    numerical: "Numerical",
    match: "Match the Following",
    case_study: "Case Study",
    passage: "Passage",
    short: "Short Answer",
    long: "Long Answer",
    fill_blank: "Fill in the Blank",
    one_word: "One Word",
  };
  return map[t] ?? t;
}

function inferPrimaryType(dna: Record<string, unknown>): QType {
  const list = Array.isArray(dna.questionTypeDistribution)
    ? (dna.questionTypeDistribution as Array<{ type?: string; percent?: number }>)
    : [];
  const top = [...list].sort((a, b) => (b.percent ?? 0) - (a.percent ?? 0))[0];
  const valid: QType[] = [
    "mcq_single", "mcq_multi", "true_false", "fill_blank",
    "assertion_reason", "match", "case_study", "passage",
    "numerical", "short", "long", "one_word",
  ];
  return (valid.includes(top?.type as QType) ? (top!.type as QType) : "mcq_single");
}

function pickMarks(dna: Record<string, unknown>): number {
  const total = Number((dna as { totalMarks?: number }).totalMarks ?? 0);
  const qs = Number((dna as { totalQuestions?: number }).totalQuestions ?? 0);
  if (total > 0 && qs > 0) return Math.max(1, Math.round(total / qs));
  return 4;
}

function pickNegative(dna: Record<string, unknown>): number {
  const raw = String((dna as { negativeMarking?: string }).negativeMarking ?? "");
  const m = raw.match(/(\d+(\.\d+)?)/);
  return m ? Number(m[1]) : 0;
}
