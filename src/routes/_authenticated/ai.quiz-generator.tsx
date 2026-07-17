import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Wand2, Sparkles, Loader2, Clock, CheckCircle2, ChevronRight, ChevronLeft, ArrowRight,
  Timer, ListChecks, Gauge, Languages, Percent, Shuffle,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { SourcePicker } from "@/components/quiz/source-picker";
import {
  DEFAULT_SETTINGS, EXAM_PRESETS, FORMAT_LABELS, type Difficulty, type ExamPreset,
  type QuestionKind, type QuizPayload, type QuizSettings, type SourceRef,
} from "@/lib/quiz-types";
import { buildQuizPrompt, normalizeQuestions, extractTitle } from "@/lib/quiz-prompt";
import { generateQuiz } from "@/lib/ai.functions";
import { friendlyError } from "@/lib/ai-microcopy";
import { retryWithTimeout } from "@/lib/retry";
import { COPY } from "@/lib/microcopy";
import { LearningLauncher } from "@/components/learning/learning-launcher";
import { quizToLearningItems } from "@/lib/session/adapters/quiz";
import { Link } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/ai/quiz-generator")({
  head: () => ({ meta: [
    { title: `${COPY.terms.quiz} Generator — Anusandhan` },
    { name: "description", content: `Generate exam-quality ${COPY.terms.quiz.toLowerCase()}zes from PDFs, notes, chapters, or any topic — with instant ${COPY.terms.raman} explanations.` },
  ] }),
  component: QuizGeneratorPage,
});


type Step = 0 | 1 | 2 | 3;
const STEPS: { id: Step; label: string }[] = [
  { id: 0, label: "Source" },
  { id: 1, label: "Format" },
  { id: 2, label: "Customize" },
  { id: 3, label: "Review" },
];

function QuizGeneratorPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>(0);
  const [settings, setSettings] = useState<QuizSettings>(DEFAULT_SETTINGS);

  const [ready, setReady] = useState<{ id: string; payload: QuizPayload } | null>(null);

  // Consume PDF handoff.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const { consumeSeed } = await import("@/lib/pdf-handoff");
      const seed = consumeSeed("quiz");
      if (!seed || cancelled) return;
      const src: SourceRef = {
        kind: "text",
        label: seed.docTitle,
        text: seed.selection,
        pdfTitle: seed.docTitle,
        chapterTitle: seed.chapterTitle || undefined,
        pageStart: seed.page,
      };
      setSettings((s) => ({ ...s, source: src }));
      toast.success(`Seeded from "${seed.docTitle}".`);
    })();
    return () => { cancelled = true; };
  }, []);

  const setSource = (source: SourceRef) => setSettings((s) => ({ ...s, source }));
  const applyExam = (p: ExamPreset) => setSettings((s) => ({ ...s, examStyle: p, ...(EXAM_PRESETS[p].defaults || {}) }));

  const { data: history = [] } = useQuery({
    queryKey: ["ai-quiz-gens", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("ai_quiz_generations").select("*")
        .order("created_at", { ascending: false }).limit(8);
      return data || [];
    },
  });

  const generate = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Sign in required");
      const prompt = buildQuizPrompt(settings);
      const genRow = await supabase.from("ai_quiz_generations").insert({
        user_id: user.id,
        topic: settings.source.label || settings.source.topic || "Quiz",
        difficulty: settings.difficulty,
        question_count: settings.count,
        status: "pending",
        payload: { settings } as any,
      }).select("id").single();
      const genId = genRow.data?.id;

      let raw: any;
      try {
        raw = await retryWithTimeout(() => generateQuiz({ data: {
          system: prompt.system,
          prompt: prompt.user,
          settings,
        } as any }), { timeoutMs: 60_000 });
      } catch (err) {
        if (genId) await supabase.from("ai_quiz_generations").update({ status: "failed" }).eq("id", genId);
        throw err;
      }
      const anyRaw: any = raw;
      const payload = anyRaw?.content ?? anyRaw?.text ?? anyRaw?.result ?? anyRaw?.data ?? anyRaw;
      let questions = normalizeQuestions(payload, settings.formats);
      if (questions.length === 0) {
        try {
          const retry: any = await retryWithTimeout(() => generateQuiz({ data: {
            system: prompt.system,
            prompt: `${prompt.user}\n\nStrict reminder: respond ONLY as valid JSON. Do not include markdown fences.`,
            settings,
          } as any }), { retries: 1, timeoutMs: 60_000 });
          const retryPayload = retry?.content ?? retry?.text ?? retry?.result ?? retry?.data ?? retry;
          questions = normalizeQuestions(retryPayload, settings.formats);
        } catch { /* fall through */ }
      }
      if (questions.length === 0) {
        if (genId) await supabase.from("ai_quiz_generations").update({ status: "failed" }).eq("id", genId);
        throw new Error("Raman couldn't build a valid quiz. Try a shorter source or fewer formats.");
      }
      const title = extractTitle(payload, settings.source.label || "Quiz");
      const finalQuestions = settings.shuffle ? [...questions].sort(() => Math.random() - 0.5) : questions;
      const quizPayload: QuizPayload = { title, questions: finalQuestions, settings };

      const inserted = await supabase.from("ai_generated_quizzes").insert({
        user_id: user.id,
        title,
        source_type: settings.source.kind,
        source_content:
          settings.source.kind === "text" ? settings.source.text?.slice(0, 4000)
          : settings.source.kind === "topic" ? settings.source.topic
          : settings.source.label,
        settings: settings as any,
        questions: finalQuestions as any,
        status: "ready",
      }).select("id").single();

      if (genId) await supabase.from("ai_quiz_generations").update({
        status: inserted.error ? "failed" : "ready",
        generated_quiz_id: null,
      }).eq("id", genId);

      if (inserted.error || !inserted.data) throw inserted.error || new Error("Failed to save quiz");
      return { id: inserted.data.id, payload: quizPayload };
    },
    onSuccess: ({ id, payload }) => {
      qc.invalidateQueries({ queryKey: ["ai-quiz-gens"] });
      qc.invalidateQueries({ queryKey: ["ai-quizzes"] });
      toast.success("Quiz ready — choose how you'd like to start.");
      setReady({ id, payload });
    },
    onError: (err: any) => {
      const fe = friendlyError(err?.code, err?.message);
      toast.error(fe.title, { description: fe.body });
    },
  });

  const canProceed = useMemo(() => {
    const s = settings.source;
    if (step === 0) {
      if (s.kind === "topic") return !!(s.topic || "").trim();
      if (s.kind === "text") return !!(s.text || "").trim();
      if (s.kind === "notes") return !!s.noteId;
      if (s.kind === "pdf") return !!s.pdfId;
      if (s.kind === "chapter") return !!s.chapterTitle;
      if (s.kind === "exam") return !!s.exam;
      return false;
    }
    if (step === 1) return settings.formats.length > 0;
    return true;
  }, [step, settings]);

  return (
    <AppShell>
      <PageCanvas>
      <header className="mb-6">
        <div className="flex items-center gap-3">
          <div className="size-12 rounded-2xl bg-brand-soft text-brand grid place-items-center">
            <Wand2 className="size-6" />
          </div>
          <div>
            <h1 className="font-heading text-3xl font-bold">Quiz Generator</h1>
            <p className="text-muted-foreground text-sm">Turn any source into an exam-quality quiz with Raman's explanations.</p>
          </div>
        </div>
      </header>

      {/* Stepper */}
      <div className="mb-6 flex items-center gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Steps">
        {STEPS.map((s, i) => {
          const active = step === s.id;
          const done = step > s.id;
          return (
            <button key={s.id} onClick={() => setStep(s.id)} role="tab" aria-selected={active}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold border transition min-h-11 ${
                active ? "border-brand bg-brand-soft text-brand"
                : done ? "border-success/40 bg-success/10 text-success"
                : "border-border text-muted-foreground hover:bg-surface"
              }`}>
              <span className={`size-6 rounded-full grid place-items-center text-[11px] font-bold ${
                active ? "bg-brand text-brand-foreground" : done ? "bg-success text-success-foreground" : "bg-surface"
              }`}>{done ? <CheckCircle2 className="size-3.5" /> : i + 1}</span>
              {s.label}
              {i < STEPS.length - 1 && <ChevronRight className="size-3.5 opacity-60" />}
            </button>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-[1fr_320px] gap-6">
        <div className="bg-card border border-border rounded-3xl p-5 sm:p-6 shadow-sm min-h-[380px]">
          {step === 0 && (
            <>
              <StepHeading icon={Sparkles} title="Choose a source" subtitle="Where should Raman pull the questions from?" />
              <SourcePicker value={settings.source} onChange={setSource} onExamPreset={applyExam} />
            </>
          )}

          {step === 1 && (
            <>
              <StepHeading icon={ListChecks} title="Pick question formats" subtitle="Mix and match — Raman will balance the count." />
              <div className="grid sm:grid-cols-2 gap-2">
                {(Object.keys(FORMAT_LABELS) as QuestionKind[]).map((k) => {
                  const active = settings.formats.includes(k);
                  return (
                    <button key={k} onClick={() => setSettings((s) => ({
                      ...s,
                      formats: active ? s.formats.filter((x) => x !== k) : [...s.formats, k],
                    }))}
                      className={`p-3.5 rounded-xl border text-left transition min-h-14 ${
                        active ? "border-brand bg-brand-soft" : "border-border hover:border-brand/50 hover:bg-surface"
                      }`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm">{FORMAT_LABELS[k]}</span>
                        {active && <CheckCircle2 className="size-4 text-brand" />}
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-1">{describeFormat(k)}</div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <StepHeading icon={Gauge} title="Customize" subtitle="Difficulty, timing, and exam rules." />
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Difficulty" icon={Gauge}>
                  <select value={settings.difficulty} onChange={(e) => setSettings((s) => ({ ...s, difficulty: e.target.value as Difficulty }))}
                    className="input">
                    <option value="easy">Easy</option><option value="medium">Medium</option>
                    <option value="hard">Hard</option><option value="expert">Expert</option>
                  </select>
                </Field>
                <Field label="Number of questions">
                  <input type="range" min={5} max={50} step={1} value={settings.count}
                    onChange={(e) => setSettings((s) => ({ ...s, count: Number(e.target.value) }))} className="w-full accent-brand" />
                  <div className="text-xs text-muted-foreground mt-1">{settings.count} questions</div>
                </Field>
                <Field label="Language" icon={Languages}>
                  <select value={settings.language} onChange={(e) => setSettings((s) => ({ ...s, language: e.target.value as any }))} className="input">
                    <option value="en">English</option>
                    <option value="hi">Hindi</option>
                    <option value="bilingual">Bilingual</option>
                  </select>
                </Field>
                <Field label="Exam style">
                  <select value={settings.examStyle} onChange={(e) => applyExam(e.target.value as ExamPreset)} className="input">
                    {(Object.keys(EXAM_PRESETS) as ExamPreset[]).map((k) => <option key={k} value={k}>{EXAM_PRESETS[k].label}</option>)}
                  </select>
                </Field>
                <Field label="Total timer" icon={Timer}>
                  <select value={settings.totalTimerSeconds} onChange={(e) => setSettings((s) => ({ ...s, totalTimerSeconds: Number(e.target.value) }))} className="input">
                    <option value={0}>Off</option>
                    <option value={5 * 60}>5 min</option><option value={10 * 60}>10 min</option>
                    <option value={20 * 60}>20 min</option><option value={30 * 60}>30 min</option>
                    <option value={60 * 60}>60 min</option><option value={120 * 60}>120 min</option>
                  </select>
                </Field>
                <Field label="Syllabus coverage" icon={Percent}>
                  <input type="range" min={0.25} max={1} step={0.05} value={settings.syllabusCoverage}
                    onChange={(e) => setSettings((s) => ({ ...s, syllabusCoverage: Number(e.target.value) }))} className="w-full accent-brand" />
                  <div className="text-xs text-muted-foreground mt-1">{Math.round(settings.syllabusCoverage * 100)}% of source</div>
                </Field>
                <Field label="Negative marking">
                  <select value={settings.negativeMarking} onChange={(e) => setSettings((s) => ({ ...s, negativeMarking: Number(e.target.value) }))} className="input">
                    <option value={0}>None</option><option value={0.25}>−¼</option>
                    <option value={0.33}>−⅓</option><option value={0.5}>−½</option><option value={1}>−1</option>
                  </select>
                </Field>
                <div className="sm:col-span-2 grid sm:grid-cols-2 gap-3">
                  <Toggle icon={Shuffle} label="Shuffle questions" value={settings.shuffle} onChange={(v) => setSettings((s) => ({ ...s, shuffle: v }))} />
                  <Toggle icon={Sparkles} label="Show hints during attempt" value={settings.showHints} onChange={(v) => setSettings((s) => ({ ...s, showHints: v }))} />
                </div>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <StepHeading icon={Sparkles} title="Ready to generate" subtitle="Review the plan and let Raman build the quiz." />
              <div className="grid sm:grid-cols-2 gap-3 text-sm">
                <Summary k="Source" v={`${settings.source.kind} · ${settings.source.label || "—"}`} />
                <Summary k="Formats" v={settings.formats.map((f) => FORMAT_LABELS[f]).join(", ") || "—"} />
                <Summary k="Difficulty" v={settings.difficulty} />
                <Summary k="Questions" v={String(settings.count)} />
                <Summary k="Exam style" v={EXAM_PRESETS[settings.examStyle].label} />
                <Summary k="Language" v={settings.language} />
                <Summary k="Timer" v={settings.totalTimerSeconds ? `${Math.round(settings.totalTimerSeconds / 60)} min` : "Off"} />
                <Summary k="Negative marking" v={settings.negativeMarking ? `−${settings.negativeMarking}` : "None"} />
              </div>
              <button
                onClick={() => generate.mutate()}
                disabled={generate.isPending}
                className="mt-6 w-full sm:w-auto inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-brand text-brand-foreground font-bold shadow-brand hover:opacity-95 transition disabled:opacity-60 min-h-12">
                {generate.isPending ? <Loader2 className="size-4 animate-spin" /> : <Wand2 className="size-4" />}
                {generate.isPending ? "Raman is writing your quiz…" : "Generate quiz"}
              </button>
              <p className="mt-2 text-xs text-muted-foreground">
                Takes ~10–30s depending on length. When ready, you can start a guided Learning Session or open the classic Quiz Studio.
              </p>

              {ready && <QuizReadyPanel id={ready.id} payload={ready.payload} onLegacy={() => navigate({ to: "/ai/quiz-studio", search: { quiz: ready.id, attempt: 1 } as any })} />}
            </>
          )}

          {/* Step nav */}
          <div className="mt-8 pt-5 border-t border-border flex items-center justify-between gap-2">
            <button onClick={() => setStep((s) => Math.max(0, s - 1) as Step)} disabled={step === 0}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-border font-semibold text-sm min-h-11 disabled:opacity-40">
              <ChevronLeft className="size-4" /> Back
            </button>
            {step < 3 ? (
              <button onClick={() => setStep((s) => Math.min(3, s + 1) as Step)} disabled={!canProceed}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-brand text-brand-foreground font-semibold text-sm min-h-11 disabled:opacity-40">
                Continue <ArrowRight className="size-4" />
              </button>
            ) : <span />}
          </div>
        </div>

        {/* History */}
        <aside className="bg-card border border-border rounded-3xl p-5 h-fit">
          <h3 className="font-heading font-bold mb-3">Recent generations</h3>
          <div className="space-y-2">
            {history.map((h: any) => (
              <div key={h.id} className="p-3 bg-surface border border-border rounded-xl">
                <div className="text-sm font-semibold truncate">{h.topic}</div>
                <div className="text-[11px] text-muted-foreground mt-0.5">{h.question_count} qs · {h.difficulty}</div>
                <StatusPill status={h.status} />
              </div>
            ))}
            {!history.length && <div className="text-sm text-muted-foreground py-6 text-center">Your history will appear here.</div>}
          </div>
        </aside>
      </div>
          </PageCanvas>
    </AppShell>
  );
}

function StepHeading({ icon: Icon, title, subtitle }: { icon: any; title: string; subtitle: string }) {
  return (
    <div className="mb-5">
      <div className="flex items-center gap-2">
        <Icon className="size-4 text-brand" />
        <h2 className="font-heading font-bold text-lg">{title}</h2>
      </div>
      <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>
    </div>
  );
}

function Field({ label, icon: Icon, children }: { label: string; icon?: any; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground inline-flex items-center gap-1">
        {Icon && <Icon className="size-3" />} {label}
      </span>
      <div className="mt-1.5 [&_.input]:w-full [&_.input]:px-3.5 [&_.input]:py-3 [&_.input]:bg-surface [&_.input]:border [&_.input]:border-border [&_.input]:rounded-xl [&_.input]:text-sm [&_.input]:min-h-11 [&_.input]:focus:outline-none [&_.input]:focus:border-brand">
        {children}
      </div>
    </label>
  );
}

function Toggle({ icon: Icon, label, value, onChange }: { icon: any; label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!value)} type="button"
      className={`w-full inline-flex items-center justify-between gap-3 p-3 rounded-xl border min-h-14 transition ${
        value ? "border-brand bg-brand-soft" : "border-border hover:bg-surface"
      }`}>
      <span className="inline-flex items-center gap-2 text-sm font-semibold"><Icon className="size-4 text-brand" /> {label}</span>
      <span className={`w-10 h-6 rounded-full relative transition ${value ? "bg-brand" : "bg-surface border border-border"}`}>
        <span className={`absolute top-0.5 size-5 rounded-full bg-background shadow transition ${value ? "left-[calc(100%-1.375rem)]" : "left-0.5"}`} />
      </span>
    </button>
  );
}

function Summary({ k, v }: { k: string; v: string }) {
  return (
    <div className="p-3 rounded-xl bg-surface border border-border">
      <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{k}</div>
      <div className="text-sm font-semibold mt-0.5 truncate">{v}</div>
    </div>
  );
}

function describeFormat(k: QuestionKind): string {
  return ({
    mcq: "Four options, one correct.",
    tf: "Quick true / false calls.",
    fib: "Fill a missing term or number.",
    short: "One-line written answer, AI graded.",
    ar: "Assertion + Reason pairs — great for boards & UPSC.",
    match: "Match items from two columns.",
    numerical: "Numeric answer with tolerance.",
    case: "Passage followed by 3–5 questions.",
  } as Record<QuestionKind, string>)[k];
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string; icon: any }> = {
    pending: { label: "Queued", cls: "bg-warning/15 text-warning", icon: Clock },
    ready: { label: "Ready", cls: "bg-success/15 text-success", icon: CheckCircle2 },
    failed: { label: "Failed", cls: "bg-destructive/15 text-destructive", icon: Clock },
  };
  const s = map[status] || map.pending;
  const Icon = s.icon;
  return (
    <span className={`mt-1.5 inline-flex text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider items-center gap-1 ${s.cls}`}>
      <Icon className="size-3" /> {s.label}
    </span>
  );
}

function QuizReadyPanel({ id, payload, onLegacy }: { id: string; payload: QuizPayload; onLegacy: () => void }) {
  const items = useMemo(() => quizToLearningItems(payload), [payload]);
  return (
    <div className="mt-6 rounded-2xl border border-brand/30 bg-brand-soft/40 p-5">
      <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-brand font-semibold">
        <Sparkles className="size-3.5" /> Quiz ready · {items.length} questions
      </div>
      <p className="mt-2 text-sm">
        Start a guided Learning Session — Raman will pace, adapt, and coach — or open the classic Quiz Studio.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <LearningLauncher
          source="quiz"
          profile="quiz"
          scopeLabel={payload.title}
          items={items}
          label="Start Learning Session"
          variant="default"
        />
        <button onClick={onLegacy} className="text-sm font-semibold text-brand hover:underline">
          Open in Quiz Studio →
        </button>
      </div>
      <p className="mt-3 text-[11px] text-muted-foreground">
        Quiz id: <span className="font-mono">{id.slice(0, 8)}</span>
      </p>
    </div>
  );
}
