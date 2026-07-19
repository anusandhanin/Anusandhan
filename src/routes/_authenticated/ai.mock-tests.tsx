import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Sparkles, Plus, Search, Pin, PinOff, Trash2, Archive, Folder, FolderPlus,
  Play, Clock, Trophy, Target, Flag, ChevronLeft, ChevronRight, Check,
  AlertCircle, Maximize2, Minimize2, Sun, Moon, BarChart3, Bookmark,
  ArrowLeft, Copy, BookOpen, ListChecks, Activity, Zap, Star,
  Loader2, X, Calendar, FileText, Image as ImageIcon, Network, Layers,
  GraduationCap, MessageSquare, Wand2, Brain, Timer, Gauge, TrendingUp,
  Keyboard, Eye,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import {
  EXAM_TEMPLATES, QTYPE_META, generateMockTest, scoreAttempt,
  hydrateQuestionFromAI,
  loadTests, saveTests, loadFolders, saveFolders, loadAttempts, saveAttempts,
  loadContinue, saveContinue,
  type ExamType, type QType, type SourceKind, type Difficulty, type TestMode,
  type MockTest, type MockFolder, type MockAttempt, type MockAnswerState,
} from "@/lib/mock-tests";
import { RecoveryView } from "@/components/mock-tests/intelligence-view";
import { recoveryFor } from "@/lib/mock-intelligence";
import {
  PreflightScreen, ResumeCard, AchievementBar, RamanMemory,
  TeacherJournal, ExamReplay,
} from "@/components/mock-tests/teacher-views";
import { recordLearningEvent, bumpChallengeProgress, syncMissionProgress } from "@/lib/learning-engine";
import { useStudioHandoff } from "@/components/ai/shared/use-studio-handoff";
import { PyqBlueprintPanel } from "@/components/mock-tests/pyq-blueprint-panel";
import { PyqPaperStudio } from "@/components/mock-tests/pyq-paper-studio";
import { BlueprintPreview, GOAL_META, type BuilderGoal } from "@/components/mock-tests/blueprint-preview";
import { StudioDashboard } from "@/components/mock-tests/studio/dashboard";
import { GeneratorShell } from "@/components/mock-tests/studio/generator/generator-shell";
import { StudioLibrary } from "@/components/mock-tests/studio/library";
import { StudioAnalytics } from "@/components/mock-tests/studio/analytics";
import { AIReviewPanel, ReviewCards } from "@/components/mock-tests/studio/review";
import { ExamIntelligenceReport } from "@/components/mock-tests/studio/intelligence/exam-intelligence-report";

import { FloatingFocusButton } from "@/lib/focus-mode";
export const Route = createFileRoute("/_authenticated/ai/mock-tests")({
  // Accept optional context params from the orchestrator so links from
  // Home / Classroom / Exam Hub can deep-link into the right initial view
  // without duplicating routes or engines. Every field is optional.
  validateSearch: (raw: Record<string, unknown>) => ({
    ctx: typeof raw.ctx === "string" ? raw.ctx : undefined,
    mode: typeof raw.mode === "string" ? raw.mode : undefined,
    exam: typeof raw.exam === "string" ? raw.exam : undefined,
    subject: typeof raw.subject === "string" ? raw.subject : undefined,
    chapter: typeof raw.chapter === "string" ? raw.chapter : undefined,
    attempt: typeof raw.attempt === "string" ? raw.attempt : undefined,
    label: typeof raw.label === "string" ? raw.label : undefined,
    origin: typeof raw.origin === "string" ? raw.origin : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Mock Test Studio — Anusandhan" },
      { name: "description", content: "A calm, exam-grade mock test experience with palette, timer, and AI review." },
    ],
  }),
  component: MockTestStudio,
});

type View = "dashboard" | "library" | "create" | "pyq" | "preflight" | "runner" | "results" | "recovery" | "analytics";

const SOURCE_OPTIONS: { id: SourceKind; label: string; icon: any; desc: string }[] = [
  { id: "topic",          label: "Manual Topic",        icon: Sparkles,     desc: "Type any topic" },
  { id: "chapter",        label: "Chapter",             icon: BookOpen,     desc: "Single chapter" },
  { id: "subject",        label: "Subject",             icon: GraduationCap,desc: "Full subject" },
  { id: "multi_chapter",  label: "Multiple Chapters",   icon: ListChecks,   desc: "Combine chapters" },
  { id: "entire_subject", label: "Entire Subject",      icon: BookOpen,     desc: "Comprehensive" },
  { id: "ai_notes",       label: "Notes",            icon: FileText,     desc: "From your notes" },
  { id: "pdf",            label: "Upload PDF",          icon: FileText,     desc: "PDF document" },
  { id: "image",          label: "Upload Images",       icon: ImageIcon,    desc: "Photo / scan" },
  { id: "flashcards",     label: "Flashcards",          icon: Layers,       desc: "From a deck" },
  { id: "mindmap",        label: "Mind Map",            icon: Network,      desc: "From a map" },
  { id: "infographic",    label: "Infographic",         icon: ImageIcon,    desc: "From visual" },
  { id: "raman_chat",     label: "Raman Conversation",  icon: MessageSquare,desc: "From a chat" },
  { id: "previous_quiz",  label: "Previous Quiz",       icon: Wand2,        desc: "Re-use a quiz" },
  { id: "previous_mock",  label: "Previous Mock Test",  icon: Trophy,       desc: "Re-use a mock" },
];

/* ============================== SHELL ============================== */

export function MockTestStudio() {
  const [view, setView] = useState<View>("dashboard");
  const [tests, setTests] = useState<MockTest[]>([]);
  const [folders, setFolders] = useState<MockFolder[]>([]);
  const [attempts, setAttempts] = useState<MockAttempt[]>([]);
  const [activeTestId, setActiveTestId] = useState<string | null>(null);
  const [activeAttemptId, setActiveAttemptId] = useState<string | null>(null);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const loadedTests = loadTests();
    const loadedAttempts = loadAttempts();
    setTests(loadedTests);
    setFolders(loadFolders());
    setAttempts(loadedAttempts);

    // Consume any launch payload delivered via the launch-bus. This is
    // the single orchestration entry point — URL stays stable at
    // /ai/mock-tests; behaviour resolves from the payload + adaptive
    // preset for the declared learning intent.
    void (async () => {
      const [{ consumeLaunchPayload }, { resolvePreset }, { computePersonalization }, { emitMockLearningEvent }] = await Promise.all([
        import("@/lib/mock-tests/launch-bus"),
        import("@/lib/mock-tests/presets"),
        import("@/lib/mock-tests/personalization"),
        import("@/lib/mock-tests/learning-events"),
      ]);
      const payload = consumeLaunchPayload();
      if (!payload) return;

      // Adaptive preset — nudges question count / difficulty / mix from
      // the learning signals the platform already stores.
      const personalization = computePersonalization({
        examName: payload.metadata?.examName,
        subject: payload.metadata?.subject,
        chapter: payload.metadata?.chapter,
      });
      const preset = resolvePreset(payload, personalization);
      if (preset) {
        // Surface the auto-configured intent to the student. The
        // generator view reads any extras attached to the payload for
        // future entry points.
        toast.message(preset.label, { description: preset.rationale });
      }

      switch (payload.mode) {
        case "resume": {
          const attemptId = payload.metadata?.attemptId ?? loadContinue();
          const att = attemptId
            ? loadedAttempts.find((a) => a.id === attemptId && a.status === "in_progress")
            : loadedAttempts.find((a) => a.status === "in_progress");
          if (att) {
            setActiveTestId(att.testId);
            setActiveAttemptId(att.id);
            saveContinue(att.id);
            setView("runner");
            emitMockLearningEvent({ kind: "mock_resumed", attemptId: att.id, testId: att.testId, payload });
          } else {
            setView("dashboard");
          }
          break;
        }
        case "review": {
          if (payload.metadata?.attemptId) {
            const att = loadedAttempts.find((a) => a.id === payload.metadata!.attemptId);
            if (att) {
              setActiveTestId(att.testId);
              setActiveAttemptId(att.id);
              setView("results");
              break;
            }
          }
          setView("analytics");
          break;
        }
        case "pyq":
          setView("pyq");
          break;
        case "adaptive":
        case "full":
        case "sectional":
        case "timed":
        case "untimed":
        case "weak-area":
        case "revision":
        case "retry-incorrect":
        case "topic":
        case "create":
        default:
          setView("create");
          emitMockLearningEvent({
            kind: payload.intent === "revision" ? "mock_revision_test"
              : payload.intent === "weak-topic" ? "mock_weak_area_practice"
              : payload.intent === "exam-readiness" ? "mock_full_length_completed"
              : "mock_started",
            payload,
          });
          break;
      }
    })();
  }, []);

  const persistTests = (t: MockTest[]) => { setTests(t); saveTests(t); };
  const persistFolders = (f: MockFolder[]) => { setFolders(f); saveFolders(f); };
  const persistAttempts = (a: MockAttempt[]) => { setAttempts(a); saveAttempts(a); };

  const activeTest = tests.find((t) => t.id === activeTestId) || null;
  const activeAttempt = attempts.find((a) => a.id === activeAttemptId) || null;

  // Universal LearningContext handoff — jump to create view when Raman recommends a mock test.
  const handoff = useStudioHandoff({
    source: "mock-test",
    onContext: () => { setView("create"); },
  });

  return (
    <AppShell>
      <FloatingFocusButton module="mock" />
      {handoff.banner}
      <PageCanvas>
      <div className={dark ? "dark" : ""}>

        <div className="dark:bg-slate-950 dark:text-slate-100 -mx-2 px-2 rounded-3xl transition-colors">
          {view === "dashboard" && (
            <Dashboard
              tests={tests}
              attempts={attempts}
              onCreate={() => setView("create")}
              onPyq={() => setView("pyq")}
              onLibrary={() => setView("library")}
              onAnalytics={() => setView("analytics")}
              onContinue={() => {
                const id = loadContinue();
                const att = attempts.find((a) => a.id === id && a.status === "in_progress");
                if (!att) return toast.info("No test in progress.");
                setActiveTestId(att.testId);
                setActiveAttemptId(att.id);
                setView("runner");
              }}
              onOpen={(t) => { setActiveTestId(t.id); setView("library"); }}
              onReview={(a) => {
                setActiveTestId(a.testId);
                setActiveAttemptId(a.id);
                setView("results");
              }}
            />
          )}
          {view === "analytics" && (
            <StudioAnalytics
              tests={tests}
              attempts={attempts}
              continueId={typeof window !== "undefined" ? loadContinue() : null}
              onBack={() => setView("dashboard")}
              onCreate={() => setView("create")}
              onPyq={() => setView("pyq")}
              onLibrary={() => setView("library")}
              onReview={(a) => {
                setActiveTestId(a.testId);
                setActiveAttemptId(a.id);
                setView("results");
              }}
            />
          )}
          {view === "pyq" && (
            <PyqPaperStudio
              onCancel={() => setView("dashboard")}
              onCreated={(t) => {
                persistTests([t, ...tests]);
                setActiveTestId(t.id);
                toast.success("Mock test ready");
                setView("library");
              }}
            />
          )}
          {view === "library" && (
            <StudioLibrary
              tests={tests}
              folders={folders}
              attempts={attempts}
              onBack={() => setView("dashboard")}
              onCreate={() => setView("create")}
              onPyq={() => setView("pyq")}
              onStart={(t) => {
                setActiveTestId(t.id);
                setActiveAttemptId(null);
                setView("preflight");
              }}
              onResume={(a) => {
                setActiveTestId(a.testId);
                setActiveAttemptId(a.id);
                saveContinue(a.id);
                setView("runner");
              }}
              onReview={(a) => {
                setActiveTestId(a.testId);
                setActiveAttemptId(a.id);
                setView("results");
              }}
              setTests={persistTests}
            />
          )}
          {view === "create" && (
            <GeneratorShell
              tests={tests}
              attempts={attempts}
              onCancel={() => setView("dashboard")}
              onPyq={() => setView("pyq")}
              onCreated={(t) => {
                persistTests([t, ...tests]);
                setActiveTestId(t.id);
                toast.success("Mock test ready");
                setView("library");
              }}
              renderAdvanced={() => (
                <Creator
                  tests={tests}
                  folders={folders}
                  onCancel={() => setView("dashboard")}
                  onCreated={(t) => {
                    persistTests([t, ...tests]);
                    setActiveTestId(t.id);
                    toast.success("Mock test ready");
                    setView("library");
                  }}
                />
              )}
            />
          )}
          {view === "preflight" && activeTest && (
            <PreflightScreen
              test={activeTest}
              allAttempts={attempts}
              onCancel={() => setView("library")}
              onStart={() => {
                const att: MockAttempt = {
                  id: crypto.randomUUID(),
                  testId: activeTest.id,
                  startedAt: Date.now(),
                  durationUsedSec: 0,
                  answers: {},
                  currentIndex: 0,
                  status: "in_progress",
                };
                persistAttempts([att, ...attempts]);
                saveContinue(att.id);
                setActiveAttemptId(att.id);
                setView("runner");
              }}
            />
          )}
          {view === "runner" && activeTest && activeAttempt && (
            <Runner
              test={activeTest}
              attempt={activeAttempt}
              dark={dark}
              setDark={setDark}
              onUpdate={(a) => {
                const next = attempts.map((x) => (x.id === a.id ? a : x));
                persistAttempts(next);
              }}
              onSubmit={(a) => {
                const scored = scoreAttempt(activeTest, a);
                const next = attempts.map((x) => (x.id === scored.id ? scored : x));
                persistAttempts(next);
                saveContinue(null);
                setView("results");
                // Fire-and-forget: feed Raman's learning engine. Never blocks the UI.
                void (async () => {
                  try {
                    const { ingestAttemptEvents } = await import("@/lib/learning-engine.functions");
                    const questions = activeTest.questions.map((q) => {
                      const ans = scored.answers[q.id] || {};
                      const student = ans.selected ?? ans.text ?? null;
                      const hasAnswer = student !== null && student !== undefined && student !== "" &&
                        !(Array.isArray(student) && student.length === 0);
                      const norm = (v: unknown) => Array.isArray(v) ? [...v].sort().join("|") : String(v ?? "");
                      const isCorrect = hasAnswer && norm(student) === norm(q.answer);
                      const outcome: "CORRECT" | "WRONG" | "SKIPPED" = !hasAnswer ? "SKIPPED" : isCorrect ? "CORRECT" : "WRONG";
                      return {
                        question_id: q.id,
                        subject: q.subject ?? null,
                        chapter: q.chapter ?? null,
                        topic: q.topic ?? null,
                        difficulty: q.difficulty,
                        question_type: q.type,
                        question_source: activeTest.source,
                        outcome,
                        is_bookmarked: !!ans.bookmarked,
                        confidence: ans.confidence ?? null,
                        time_spent_ms: ans.timeSpentMs ?? null,
                        student_answer: student,
                        correct_answer: q.answer,
                        prompt: q.prompt,
                        explanation: q.explanation,
                      };
                    });
                    await ingestAttemptEvents({
                      data: {
                        attempt_id: scored.id,
                        source: "mock",
                        exam: activeTest.exam,
                        mock_name: activeTest.title,
                        submitted_at: new Date().toISOString(),
                        questions,
                      },
                    });
                  } catch (err) {
                    // Silent — learning ingestion must never break the results view.
                    console.warn("[learning-engine] ingest failed", err);
                  }
                })();
              }}
              onExit={() => setView("dashboard")}
            />
          )}
          {view === "results" && activeTest && activeAttempt && (
            <Results
              test={activeTest}
              attempt={activeAttempt}
              allAttempts={attempts}
              onBack={() => setView("dashboard")}
              onRetry={() => {
                const att: MockAttempt = {
                  id: crypto.randomUUID(),
                  testId: activeTest.id,
                  startedAt: Date.now(),
                  durationUsedSec: 0,
                  answers: {},
                  currentIndex: 0,
                  status: "in_progress",
                };
                persistAttempts([att, ...attempts]);
                saveContinue(att.id);
                setActiveAttemptId(att.id);
                setView("runner");
              }}
              onRecovery={() => setView("recovery")}
            />
          )}
          {view === "recovery" && activeTest && activeAttempt && (
            <RecoveryView
              test={activeTest}
              attempt={activeAttempt}
              allTests={tests}
              allAttempts={attempts}
              onBack={() => setView("results")}
              onRetryTest={() => {
                const att: MockAttempt = {
                  id: crypto.randomUUID(),
                  testId: activeTest.id,
                  startedAt: Date.now(),
                  durationUsedSec: 0,
                  answers: {},
                  currentIndex: 0,
                  status: "in_progress",
                };
                persistAttempts([att, ...attempts]);
                saveContinue(att.id);
                setActiveAttemptId(att.id);
                setView("runner");
              }}
            />
          )}
        </div>
      </div>
      </PageCanvas>
    </AppShell>
  );
}

/* ============================== DASHBOARD ============================== */

function Dashboard({
  tests, attempts, onCreate, onPyq, onLibrary, onAnalytics, onContinue, onOpen, onReview,
}: {
  tests: MockTest[]; attempts: MockAttempt[];
  onCreate: () => void; onPyq: () => void; onLibrary: () => void; onAnalytics: () => void; onContinue: () => void;
  onOpen: (t: MockTest) => void; onReview: (a: MockAttempt) => void;
}) {
  const continueId = typeof window !== "undefined" ? loadContinue() : null;
  return (
    <StudioDashboard
      tests={tests}
      attempts={attempts}
      continueId={continueId}
      onCreate={onCreate}
      onPyq={onPyq}
      onLibrary={onLibrary}
      onAnalytics={onAnalytics}
      onContinue={onContinue}
      onOpen={onOpen}
      onReview={onReview}
    />
  );
}

/* Dashboard-only helpers were extracted to
 * @/components/mock-tests/studio/dashboard. */


/* =============================== LIBRARY =============================== */

function Library({
  tests, folders, attempts, onBack, onCreate, onStart, setTests, setFolders,
}: {
  tests: MockTest[]; folders: MockFolder[]; attempts: MockAttempt[];
  onBack: () => void; onCreate: () => void; onStart: (t: MockTest) => void;
  setTests: (t: MockTest[]) => void; setFolders: (f: MockFolder[]) => void;
}) {
  const [q, setQ] = useState("");
  const [folderId, setFolderId] = useState<string | "all" | "archived" | null>("all");
  const [examFilter, setExamFilter] = useState<ExamType | "all">("all");
  const [difficultyFilter, setDifficultyFilter] = useState<Difficulty | "all">("all");
  const [durationFilter, setDurationFilter] = useState<"all" | "short" | "medium" | "long" | "full">("all");
  const [typeFilter, setTypeFilter] = useState<QType | "all">("all");
  const [languageFilter, setLanguageFilter] = useState<string>("all");
  const [sort, setSort] = useState<"recent" | "name" | "questions" | "attempted" | "rated">("recent");

  const languages = useMemo(
    () => Array.from(new Set(tests.map((t) => t.language).filter(Boolean))),
    [tests],
  );

  const filtered = useMemo(() => {
    let list = tests.slice();
    if (folderId === "archived") list = list.filter((t) => t.archived);
    else {
      list = list.filter((t) => !t.archived);
      if (folderId && folderId !== "all") list = list.filter((t) => t.folderId === folderId);
    }
    if (examFilter !== "all") list = list.filter((t) => t.exam === examFilter);
    if (difficultyFilter !== "all") list = list.filter((t) => t.difficulty === difficultyFilter);
    if (languageFilter !== "all") list = list.filter((t) => t.language === languageFilter);
    if (typeFilter !== "all") list = list.filter((t) => t.questions.some((qq) => qq.type === typeFilter));
    if (durationFilter !== "all") {
      list = list.filter((t) => {
        const d = t.durationMinutes;
        if (durationFilter === "short") return d <= 30;
        if (durationFilter === "medium") return d > 30 && d <= 60;
        if (durationFilter === "long") return d > 60 && d <= 120;
        return d > 120;
      });
    }
    if (q) {
      const s = q.toLowerCase();
      list = list.filter((t) => t.title.toLowerCase().includes(s) || t.subject?.toLowerCase().includes(s));
    }
    const attemptCount = (id: string) => attempts.filter((a) => a.testId === id).length;
    if (sort === "recent") list.sort((a, b) => b.updatedAt - a.updatedAt);
    if (sort === "name") list.sort((a, b) => a.title.localeCompare(b.title));
    if (sort === "questions") list.sort((a, b) => b.questions.length - a.questions.length);
    if (sort === "attempted") list.sort((a, b) => attemptCount(b.id) - attemptCount(a.id));
    if (sort === "rated") list.sort((a, b) => {
      const acc = (id: string) => {
        const subs = attempts.filter((x) => x.testId === id && x.status === "submitted");
        return subs.length ? subs.reduce((s, x) => s + (x.accuracy || 0), 0) / subs.length : 0;
      };
      return acc(b.id) - acc(a.id);
    });
    return list.sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned));
  }, [tests, attempts, folderId, examFilter, difficultyFilter, durationFilter, typeFilter, languageFilter, q, sort]);

  const update = (id: string, patch: Partial<MockTest>) =>
    setTests(tests.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: Date.now() } : t)));
  const remove = (id: string) => setTests(tests.filter((t) => t.id !== id));
  const duplicate = (t: MockTest) =>
    setTests([{ ...t, id: crypto.randomUUID(), title: `${t.title} (copy)`, createdAt: Date.now(), updatedAt: Date.now(), pinned: false }, ...tests]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 sm:flex sm:flex-wrap sm:justify-between">
        <div className="flex min-w-0 items-center gap-2">
          <button aria-label="Back" onClick={onBack} className="p-2 rounded-lg hover:bg-muted shrink-0">
            <ArrowLeft className="size-4" />
          </button>
          <h1 className="truncate font-heading text-xl sm:text-2xl font-semibold tracking-tight">Mock test library</h1>
        </div>
        <button onClick={onCreate} className="shrink-0 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl font-semibold flex items-center gap-2 transition">
          <Plus className="size-4" /> New
        </button>
      </div>

      <div className="grid lg:grid-cols-[240px_1fr] gap-4">
        <aside className="space-y-3">
          <div className="rounded-2xl bg-card border border-border p-3">
            <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 px-1">Folders</div>
            <FolderBtn active={folderId === "all"} onClick={() => setFolderId("all")} label="All tests" icon={<BookOpen className="size-4" />} />
            {folders.map((f) => (
              <FolderBtn key={f.id} active={folderId === f.id} onClick={() => setFolderId(f.id)} label={f.name} icon={<Folder className="size-4" />} />
            ))}
            <FolderBtn active={folderId === "archived"} onClick={() => setFolderId("archived")} label="Archived" icon={<Archive className="size-4" />} />
            <button
              onClick={() => {
                const name = prompt("Folder name?");
                if (!name) return;
                setFolders([...folders, { id: crypto.randomUUID(), name, createdAt: Date.now() }]);
              }}
              className="w-full mt-2 text-xs text-indigo-600 dark:text-indigo-400 font-semibold flex items-center gap-1 px-2 py-1.5 hover:bg-muted rounded-lg"
            >
              <FolderPlus className="size-3.5" /> New folder
            </button>
          </div>
        </aside>

        <div>
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                value={q} onChange={(e) => setQ(e.target.value)}
                placeholder="Search mock tests…"
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>
            <select value={examFilter} onChange={(e) => setExamFilter(e.target.value as any)}
              className="px-3 py-2 rounded-xl border border-border bg-card text-sm">
              <option value="all">All exams</option>
              {EXAM_TEMPLATES.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}
            </select>
            <select value={sort} onChange={(e) => setSort(e.target.value as any)}
              className="px-3 py-2 rounded-xl border border-border bg-card text-sm">
              <option value="recent">Most recent</option>
              <option value="name">Name</option>
              <option value="questions">Question count</option>
              <option value="attempted">Most attempted</option>
              <option value="rated">Highest accuracy</option>
            </select>
            <select value={difficultyFilter} onChange={(e) => setDifficultyFilter(e.target.value as any)}
              className="px-3 py-2 rounded-xl border border-border bg-card text-sm">
              <option value="all">All difficulty</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
              <option value="mixed">Mixed</option>
            </select>
            <select value={durationFilter} onChange={(e) => setDurationFilter(e.target.value as any)}
              className="px-3 py-2 rounded-xl border border-border bg-card text-sm">
              <option value="all">Any duration</option>
              <option value="short">≤ 30 min</option>
              <option value="medium">30–60 min</option>
              <option value="long">60–120 min</option>
              <option value="full">120+ min</option>
            </select>
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as any)}
              className="px-3 py-2 rounded-xl border border-border bg-card text-sm">
              <option value="all">Any type</option>
              {Object.entries(QTYPE_META).map(([id, meta]: any) => (
                <option key={id} value={id}>{meta?.label ?? id}</option>
              ))}
            </select>
            {languages.length > 1 && (
              <select value={languageFilter} onChange={(e) => setLanguageFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-border bg-card text-sm">
                <option value="all">Any language</option>
                {languages.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            )}
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border p-12 text-center bg-muted/20">
              <Trophy className="size-10 mx-auto text-muted-foreground mb-2" />
              <h3 className="font-heading font-semibold">No mock tests here</h3>
              <p className="text-sm text-muted-foreground mb-3">Generate a mock test from any source.</p>
              <button onClick={onCreate} className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl font-semibold transition">Create one</button>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {filtered.map((t) => {
                const myAttempts = attempts.filter((a) => a.testId === t.id && a.status === "submitted");
                const best = myAttempts.reduce((m, a) => Math.max(m, a.accuracy || 0), 0);
                return (
                  <div key={t.id} className="group p-4 rounded-2xl bg-card border border-border hover:border-indigo-300 dark:hover:border-indigo-700 hover:shadow-md transition flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
                          {EXAM_TEMPLATES.find((e) => e.id === t.exam)?.label}
                        </div>
                        <button
                          onClick={() => { const n = prompt("Rename test", t.title); if (n) update(t.id, { title: n }); }}
                          className="font-semibold text-sm text-left line-clamp-2 hover:text-indigo-600 dark:hover:text-indigo-400 mt-1 transition"
                        >
                          {t.title}
                        </button>
                      </div>
                      <button aria-label={t.pinned ? "Unpin" : "Pin"} onClick={() => update(t.id, { pinned: !t.pinned })} className="p-1 rounded hover:bg-muted shrink-0">
                        {t.pinned ? <Pin className="size-4 text-indigo-600 dark:text-indigo-400" /> : <PinOff className="size-4 text-muted-foreground" />}
                      </button>
                    </div>
                    <div className="text-xs text-muted-foreground flex flex-wrap gap-x-2 gap-y-1 tabular-nums">
                      <span>{t.questions.length} Q</span><span aria-hidden>·</span>
                      <span>{t.durationMinutes} min</span><span aria-hidden>·</span>
                      <span className="capitalize">{t.difficulty}</span>
                      {myAttempts.length ? <><span aria-hidden>·</span><span className="text-emerald-600 font-semibold">Best {best}%</span></> : null}
                    </div>
                    {myAttempts.length > 0 && (
                      <div className="h-1 rounded-full bg-muted overflow-hidden">
                        <div className="h-full bg-emerald-500 transition-all" style={{ width: `${best}%` }} />
                      </div>
                    )}
                    <div className="flex items-center gap-1 mt-auto pt-2 border-t border-border">
                      <button onClick={() => onStart(t)} className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition">
                        <Play className="size-3" /> Start
                      </button>
                      <button aria-label="Duplicate" onClick={() => duplicate(t)} className="p-1.5 rounded-lg hover:bg-muted"><Copy className="size-3.5" /></button>
                      <button aria-label="Archive" onClick={() => update(t.id, { archived: !t.archived })} className="p-1.5 rounded-lg hover:bg-muted"><Archive className="size-3.5" /></button>
                      <select
                        value={t.folderId || ""}
                        onChange={(e) => update(t.id, { folderId: e.target.value || null })}
                        className="text-xs bg-transparent border border-border rounded-lg px-1 py-1"
                        title="Move to folder"
                        aria-label="Move to folder"
                      >
                        <option value="">No folder</option>
                        {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                      </select>
                      <button aria-label="Delete" onClick={() => { if (confirm("Delete this test?")) remove(t.id); }} className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950 text-rose-600">
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function FolderBtn({ active, onClick, label, icon }: { active: boolean; onClick: () => void; label: string; icon: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm transition ${active ? "bg-indigo-600 text-white" : "hover:bg-muted text-muted-foreground hover:text-foreground"}`}
    >
      {icon}<span className="truncate">{label}</span>
    </button>
  );
}

/* =============================== CREATOR =============================== */

const ALL_QTYPES = Object.keys(QTYPE_META) as QType[];

function Creator({
  tests: _tests, folders: _folders, onCancel, onCreated,
}: {
  tests: MockTest[]; folders: MockFolder[];
  onCancel: () => void; onCreated: (t: MockTest) => void;
}) {
  const [step, setStep] = useState(1);
  const [title, setTitle] = useState("");
  const [exam, setExam] = useState<ExamType>("jee_main");
  const [source, setSource] = useState<SourceKind>("topic");
  const [sourceLabel, setSourceLabel] = useState("");
  const [subject, setSubject] = useState("");
  const [chapters, setChapters] = useState("");
  const [language, setLanguage] = useState("English");
  const [mode, setMode] = useState<TestMode>("exam");
  const [difficulty, setDifficulty] = useState<Difficulty>("mixed");
  const [count, setCount] = useState(20);
  const [duration, setDuration] = useState(30);
  const [marks, setMarks] = useState(4);
  const [negative, setNegative] = useState(1);
  const [rq, setRq] = useState(true);
  const [ro, setRo] = useState(true);
  const [types, setTypes] = useState<QType[]>(["mcq_single"]);
  const [scheduledAt, setScheduledAt] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [goal, setGoal] = useState<BuilderGoal>("practice");
  const [showBlueprint, setShowBlueprint] = useState(false);

  const toggleType = (t: QType) =>
    setTypes((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));

  const generate = async () => {
    if (!types.length) return toast.error("Pick at least one question type.");
    setLoading(true);
    const chapterList = chapters ? chapters.split(",").map((s) => s.trim()).filter(Boolean) : undefined;
    const t = generateMockTest({
      title, exam, source, sourceLabel: sourceLabel || subject,
      subject, chapters: chapterList,
      language, mode, difficulty, count,
      durationMinutes: duration, marksPerQuestion: marks, negativeMarking: negative,
      randomizeQuestions: rq, randomizeOptions: ro, types,
      scheduledAt: scheduledAt ? new Date(scheduledAt).getTime() : null,
    });
    try {
      const { generateMockTest: aiGen } = await import("@/lib/ai.functions");
      const res: any = await aiGen({ data: {
        exam,
        subject: subject || undefined,
        chapters: chapterList,
        language,
        difficulty,
        types,
        topic: subject || sourceLabel || title || undefined,
        prompt: `Produce exam-quality, unique questions with meaningful distractors. No placeholder text. Chapters: ${chapters || "syllabus"}.`,
        durationMinutes: duration,
        totalQuestions: count,
      } });
      const aiQs: Array<Record<string, unknown>> = Array.isArray(res?.questions) ? res.questions : [];
      if (!aiQs.length) {
        toast.error("AI didn't return any questions. Try again or narrow the topic.");
        setLoading(false);
        return;
      }
      const hydrated: typeof t.questions = [];
      for (let i = 0; i < t.questions.length && i < aiQs.length; i++) {
        const h = hydrateQuestionFromAI(t.questions[i], aiQs[i]);
        if (h) hydrated.push(h);
      }
      if (!hydrated.length) {
        toast.error("AI response was not usable. Please retry.");
        setLoading(false);
        return;
      }
      t.questions = hydrated;
      // Rebuild sections to reference only surviving questions.
      t.sections = t.sections.map((sec) => ({
        ...sec,
        questionIds: sec.questionIds.filter((id) => hydrated.some((q) => q.id === id)),
      })).filter((sec) => sec.questionIds.length);
      if (!t.sections.length) {
        t.sections = [{ id: crypto.randomUUID(), name: "Full Paper", questionIds: hydrated.map((q) => q.id) }];
      }
    } catch (e: any) {
      toast.error(e?.message || "AI generation failed. Please try again.");
      setLoading(false);
      return;
    }
    setLoading(false);
    onCreated(t);
    void (async () => {
      await recordLearningEvent({
        event_type: "mock_test_attempted",
        source: "mock-tests",
        subject: subject || null,
        topic: sourceLabel || title || null,
        difficulty,
        metadata: { exam, count, duration_minutes: duration, types },
      });
      await bumpChallengeProgress("mini_mock");
      await syncMissionProgress();
    })();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button aria-label="Back" onClick={onCancel} className="p-2 rounded-lg hover:bg-muted"><ArrowLeft className="size-4" /></button>
        <h1 className="font-heading text-2xl font-semibold tracking-tight">Advanced Builder</h1>
      </div>

      <Stepper step={step} steps={["Source", "Exam template", "Customize"]} />

      {step === 1 && (
        <div className="p-6 rounded-3xl bg-card border border-border space-y-4">
          <div>
            <h2 className="font-heading font-semibold">What's your goal today?</h2>
            <p className="text-xs text-muted-foreground mt-0.5">Raman uses this to tune difficulty, pacing, and topic mix.</p>
            <div className="flex flex-wrap gap-2 mt-3">
              {(Object.keys(GOAL_META) as BuilderGoal[]).map((g) => {
                const active = goal === g;
                return (
                  <button key={g} onClick={() => setGoal(g)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${active ? "bg-indigo-600 text-white border-indigo-600" : "border-border hover:border-indigo-300 dark:hover:border-indigo-700"}`}
                    title={GOAL_META[g].hint}>
                    {GOAL_META[g].label}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-muted-foreground mt-2 italic">{GOAL_META[goal].hint}</p>
          </div>

          <h2 className="font-heading font-semibold pt-2 border-t border-border">Choose source</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {SOURCE_OPTIONS.map((s) => {
              const Icon = s.icon;
              const active = source === s.id;
              return (
                <button
                  key={s.id}
                  onClick={() => setSource(s.id)}
                  className={`text-left p-4 rounded-2xl border transition ${active ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 ring-1 ring-indigo-500/40" : "border-border hover:border-indigo-300 dark:hover:border-indigo-700"}`}
                >
                  <Icon className={`size-5 ${active ? "text-indigo-600 dark:text-indigo-400" : "text-muted-foreground"}`} />
                  <div className="font-semibold text-sm mt-2">{s.label}</div>
                  <div className="text-xs text-muted-foreground">{s.desc}</div>
                </button>
              );
            })}
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Source label / topic">
              <input value={sourceLabel} onChange={(e) => setSourceLabel(e.target.value)}
                placeholder="e.g. Thermodynamics, Class 10 Algebra…" className="input" />
            </Field>
            <Field label="Subject">
              <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Physics, Math, GK…" className="input" />
            </Field>
            <Field label="Chapters (comma-separated)">
              <input value={chapters} onChange={(e) => setChapters(e.target.value)} placeholder="Ch 1, Ch 2…" className="input" />
            </Field>
            <Field label="Language">
              <select value={language} onChange={(e) => setLanguage(e.target.value)} className="input">
                {["English","Hindi","Bengali","Tamil","Telugu","Marathi","Gujarati","Kannada","Malayalam","Punjabi"].map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="flex justify-end">
            <button onClick={() => setStep(2)} className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl font-semibold transition">Continue →</button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="p-6 rounded-3xl bg-card border border-border space-y-4">
          <h2 className="font-heading font-semibold">Pick exam template</h2>
          {(["School","Competitive","Government","Management","Law","Other"] as const).map((g) => {
            const list = EXAM_TEMPLATES.filter((e) => e.group === g);
            if (!list.length) return null;
            return (
              <div key={g}>
                <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">{g}</div>
                <div className="flex flex-wrap gap-2">
                  {list.map((e) => {
                    const active = exam === e.id;
                    return (
                      <button key={e.id} onClick={() => setExam(e.id)}
                        className={`px-3 py-2 rounded-xl border text-sm flex items-center gap-2 transition ${active ? "border-indigo-500 bg-indigo-600 text-white" : "border-border hover:border-indigo-300 dark:hover:border-indigo-700"}`}>
                        <span>{e.icon}</span>{e.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
          <div className="flex justify-between">
            <button onClick={() => setStep(1)} className="px-4 py-2 rounded-xl border border-border hover:bg-muted transition">← Back</button>
            <button onClick={() => setStep(3)} className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl font-semibold transition">Continue →</button>
          </div>
        </div>
      )}

      {step === 3 && (
        <>
          <PyqBlueprintPanel
            exam={exam}
            totalQuestions={count}
            durationMinutes={duration}
            marksPerQuestion={marks}
            negativeMarking={negative}
            language={language}
            difficulty={difficulty}
            testMode={mode}
            titleHint={title}
            onGenerated={onCreated}
          />

        <div className="p-6 rounded-3xl bg-card border border-border space-y-5">
          <h2 className="font-heading font-semibold">Or customize an AI mock test</h2>

          <Field label="Title">
            <input value={title} onChange={(e) => setTitle(e.target.value)}
              placeholder={`${EXAM_TEMPLATES.find((e) => e.id === exam)?.label} Mock`} className="input" />
          </Field>

          <div>
            <div className="text-sm font-semibold mb-2">Question types</div>
            <div className="flex flex-wrap gap-2">
              {ALL_QTYPES.map((t) => {
                const active = types.includes(t);
                return (
                  <button key={t} onClick={() => toggleType(t)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${active ? "bg-indigo-600 text-white border-indigo-600" : "border-border hover:border-indigo-300 dark:hover:border-indigo-700"}`}>
                    {QTYPE_META[t].label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Field label="Number of questions">
              <input type="number" min={1} max={200} value={count} onChange={(e) => setCount(+e.target.value)} className="input tabular-nums" />
            </Field>
            <Field label="Duration (min)">
              <input type="number" min={1} max={360} value={duration} onChange={(e) => setDuration(+e.target.value)} className="input tabular-nums" />
            </Field>
            <Field label="Marks / question">
              <input type="number" min={1} value={marks} onChange={(e) => setMarks(+e.target.value)} className="input tabular-nums" />
            </Field>
            <Field label="Negative marking">
              <input type="number" min={0} step={0.25} value={negative} onChange={(e) => setNegative(+e.target.value)} className="input tabular-nums" />
            </Field>
            <Field label="Difficulty">
              <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)} className="input">
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
                <option value="mixed">Mixed</option>
              </select>
            </Field>
            <Field label="Mode">
              <select value={mode} onChange={(e) => setMode(e.target.value as TestMode)} className="input">
                <option value="practice">Practice</option>
                <option value="exam">Exam</option>
                <option value="section">Section-wise</option>
                <option value="topic">Topic-wise</option>
              </select>
            </Field>
            <Field label="Schedule (optional)">
              <input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} className="input" />
            </Field>
            <Field label="Options">
              <div className="flex flex-col gap-2 text-sm pt-1">
                <label className="flex items-center gap-2"><input type="checkbox" checked={rq} onChange={(e) => setRq(e.target.checked)} /> Randomize questions</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={ro} onChange={(e) => setRo(e.target.checked)} /> Randomize options</label>
              </div>
            </Field>
          </div>

          {/* Review card */}
          <div className="rounded-2xl border border-border p-4 bg-muted/30">
            <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">Review</div>
            <div className="grid sm:grid-cols-3 gap-2 text-sm tabular-nums">
              <div><span className="text-muted-foreground">Exam:</span> <span className="font-medium">{EXAM_TEMPLATES.find((e) => e.id === exam)?.label}</span></div>
              <div><span className="text-muted-foreground">Questions:</span> <span className="font-medium">{count}</span></div>
              <div><span className="text-muted-foreground">Duration:</span> <span className="font-medium">{duration} min</span></div>
              <div><span className="text-muted-foreground">Difficulty:</span> <span className="font-medium capitalize">{difficulty}</span></div>
              <div><span className="text-muted-foreground">Mode:</span> <span className="font-medium capitalize">{mode}</span></div>
              <div><span className="text-muted-foreground">Types:</span> <span className="font-medium">{types.length}</span></div>
            </div>
          </div>

          <div className="flex justify-between">
            <button onClick={() => setStep(2)} className="px-4 py-2 rounded-xl border border-border hover:bg-muted transition">← Back</button>
            <button onClick={() => {
              if (!types.length) return toast.error("Pick at least one question type.");
              setShowBlueprint(true);
            }} disabled={loading}
              className="bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2.5 rounded-xl font-semibold flex items-center gap-2 disabled:opacity-50 shadow-lg shadow-indigo-500/20 transition">
              {loading ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
              Review AI blueprint →
            </button>
          </div>
        </div>

        {showBlueprint && (
          <BlueprintPreview
            input={{
              exam,
              examLabel: EXAM_TEMPLATES.find((e) => e.id === exam)?.label ?? exam,
              title, subject, chapters, language, goal,
              difficulty, count, durationMinutes: duration, marks, negative, types,
            }}
            loading={loading}
            onCancel={() => setShowBlueprint(false)}
            onEdit={() => setShowBlueprint(false)}
            onConfirm={generate}
          />
        )}
        </>
      )}

      <style>{`.input{width:100%;padding:.5rem .75rem;border-radius:.75rem;border:1px solid hsl(var(--border));background:hsl(var(--card));font-size:.875rem} .input:focus{outline:none;box-shadow:0 0 0 3px rgba(99,102,241,.25);border-color:rgb(99 102 241)}`}</style>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-muted-foreground">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

function Stepper({ step, steps }: { step: number; steps: string[] }) {
  return (
    <div className="flex items-center gap-2 flex-wrap">
      {steps.map((s, i) => {
        const n = i + 1;
        const done = n < step, active = n === step;
        return (
          <div key={s} className="flex items-center gap-2">
            <div className={`size-7 rounded-full flex items-center justify-center text-xs font-bold transition ${active ? "bg-indigo-600 text-white ring-4 ring-indigo-500/20" : done ? "bg-emerald-500 text-white" : "bg-muted text-muted-foreground"}`}>
              {done ? <Check className="size-3.5" /> : n}
            </div>
            <span className={`text-sm ${active ? "font-semibold" : "text-muted-foreground"}`}>{s}</span>
            {i < steps.length - 1 && <ChevronRight className="size-3 text-muted-foreground mx-1" />}
          </div>
        );
      })}
    </div>
  );
}

/* =============================== RUNNER ================================ */

function Runner({
  test, attempt, dark, setDark, onUpdate, onSubmit, onExit,
}: {
  test: MockTest; attempt: MockAttempt; dark: boolean;
  setDark: (b: boolean) => void;
  onUpdate: (a: MockAttempt) => void;
  onSubmit: (a: MockAttempt) => void;
  onExit: () => void;
}) {
  const [idx, setIdx] = useState(attempt.currentIndex || 0);
  const [answers, setAnswers] = useState<Record<string, MockAnswerState>>(attempt.answers || {});
  const [elapsed, setElapsed] = useState(attempt.durationUsedSec || 0);
  const [fs, setFs] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [submitStage, setSubmitStage] = useState<null | 0 | 1 | 2>(null);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showSubmitDialog, setShowSubmitDialog] = useState(false);
  const [savedAt, setSavedAt] = useState<number>(Date.now());
  const [savedTick, setSavedTick] = useState(0);
  const lastSaveRef = useRef(Date.now());
  const visitStartRef = useRef(Date.now());
  const runnerRootRef = useRef<HTMLDivElement | null>(null);

  // Premium player modes + panels
  const [focusMode, setFocusMode] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [showCalc, setShowCalc] = useState(false);
  const [online, setOnline] = useState<boolean>(typeof navigator !== "undefined" ? navigator.onLine : true);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);

  const totalSec = test.durationMinutes * 60;
  const remaining = Math.max(0, totalSec - elapsed);

  useEffect(() => {
    const i = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(i);
  }, []);

  // Per-question time tracking — accumulate ms into answers[qid].timeSpentMs
  // whenever the active question changes or the runner unmounts. Silent —
  // never shown to the student during the exam; used only for post-test analytics.
  useEffect(() => {
    visitStartRef.current = Date.now();
    const currentId = test.questions[idx]?.id;
    return () => {
      if (!currentId) return;
      const delta = Date.now() - visitStartRef.current;
      if (delta < 200) return;
      setAnswers((cur) => {
        const prev = cur[currentId] || {};
        return { ...cur, [currentId]: { ...prev, timeSpentMs: (prev.timeSpentMs || 0) + delta } };
      });
    };
  }, [idx, test.questions]);


  useEffect(() => {
    const now = Date.now();
    if (now - lastSaveRef.current > 2000) {
      lastSaveRef.current = now;
      setSavedAt(now);
      onUpdate({ ...attempt, answers, currentIndex: idx, durationUsedSec: elapsed });
    }
  }, [answers, idx, elapsed]); // eslint-disable-line

  // Tick the "saved 3s ago" label without touching the save cadence.
  useEffect(() => {
    const i = setInterval(() => setSavedTick((n) => n + 1), 5000);
    return () => clearInterval(i);
  }, []);

  // Sync UI fs state with browser fullscreen; fall back silently on failure.
  useEffect(() => {
    const el = runnerRootRef.current;
    if (!el) return;
    const target = fs ? el : null;
    if (fs && !document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => { /* silent fallback to UI-only fs */ });
    } else if (!fs && document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => { /* ignore */ });
    }
    void target;
    const onChange = () => {
      const active = !!document.fullscreenElement;
      if (active !== fs) setFs(active);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, [fs]);

  const q = test.questions[idx];
  const a = answers[q.id] || {};
  const setA = (patch: Partial<MockAnswerState>) =>
    setAnswers((cur) => ({ ...cur, [q.id]: { ...cur[q.id], visited: true, ...patch } }));

  const goto = (i: number) => {
    setAnswers((cur) => ({ ...cur, [q.id]: { ...cur[q.id], visited: true } }));
    setIdx(Math.max(0, Math.min(test.questions.length - 1, i)));
    setPaletteOpen(false);
  };

  const doSubmit = () => {
    // Flush current question's live time before scoring so post-test analytics
    // reflect the full time spent on the last question.
    const currentId = test.questions[idx]?.id;
    const delta = Date.now() - visitStartRef.current;
    const finalAnswers = currentId && delta >= 200
      ? { ...answers, [currentId]: { ...(answers[currentId] || {}), timeSpentMs: ((answers[currentId]?.timeSpentMs) || 0) + delta } }
      : answers;
    setAnswers(finalAnswers);
    setSubmitStage(0);
    setTimeout(() => setSubmitStage(1), 500);
    setTimeout(() => setSubmitStage(2), 1150);
    setTimeout(() => onSubmit({ ...attempt, answers: finalAnswers, currentIndex: idx, durationUsedSec: elapsed }), 1650);
  };


  const submit = () => setShowSubmitDialog(true);
  const confirmSubmit = () => { setShowSubmitDialog(false); doSubmit(); };

  useEffect(() => {
    if (remaining === 0 && submitStage === null) {
      toast.info("Time's up — submitting…");
      doSubmit();
    }
  }, [remaining]); // eslint-disable-line

  const status = (qid: string) => {
    const x = answers[qid];
    if (!x) return "not-visited";
    if (x.marked && (x.selected !== undefined || x.text)) return "answered-marked";
    if (x.marked) return "marked";
    if (x.selected !== undefined || x.text) return "answered";
    return "visited";
  };
  const counts = test.questions.reduce(
    (acc, q) => { acc[status(q.id)]++; return acc; },
    { "not-visited": 0, "visited": 0, "answered": 0, "marked": 0, "answered-marked": 0 } as Record<string, number>
  );

  const jumpFirstUnanswered = () => {
    const i = test.questions.findIndex((qq) => { const s = status(qq.id); return s === "not-visited" || s === "visited"; });
    if (i >= 0) goto(i); else toast.success("Every question is answered.");
  };

  // Keyboard shortcuts
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).matches("input, textarea, select")) return;
      if (e.key === "n" || e.key === "ArrowRight") { e.preventDefault(); goto(idx + 1); }
      else if (e.key === "p" || e.key === "ArrowLeft") { e.preventDefault(); goto(idx - 1); }
      else if (e.key === "m" || e.key === "b") { e.preventDefault(); setA({ bookmarked: !a.bookmarked }); }
      else if (e.key === "r") { e.preventDefault(); setA({ marked: !a.marked }); }
      else if (e.key === "f") { e.preventDefault(); setFs((v) => !v); }
      else if (e.key === "z") { e.preventDefault(); setZenMode((v) => !v); }
      else if (e.key === "F") { e.preventDefault(); setFocusMode((v) => !v); }
      else if (e.key === "c") { e.preventDefault(); setShowCalc((v) => !v); }
      else if (e.key === "?") { e.preventDefault(); setShowShortcuts(true); }
      else if (["1","2","3","4","5","6","7","8","9"].includes(e.key) && q.options) {
        const n = parseInt(e.key, 10) - 1;
        if (q.options[n] != null) { e.preventDefault(); setA({ selected: q.options[n] }); }
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [idx, a.marked, a.bookmarked, q]); // eslint-disable-line

  const timerTone = remaining < 120 ? "danger" : remaining < 600 ? "warn" : "calm";
  const answeredCount = counts.answered + counts["answered-marked"];
  const progressPct = Math.round(((idx + 1) / test.questions.length) * 100);
  const answeredPct = Math.round((answeredCount / test.questions.length) * 100);
  const savedLabel = savedLabelFor(savedAt, savedTick);
  const finalMinuteShake = remaining > 0 && remaining <= 60 ? "cbt-shake" : "";

  return (
    <div
      ref={runnerRootRef}
      className={[
        "min-h-[100dvh] bg-[#faf7f1] dark:bg-slate-950 text-foreground antialiased",
        fs ? "fixed inset-0 z-50 overflow-auto" : "",
      ].join(" ")}
    >
      {/* HEADER — sticky */}
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-white/85 dark:bg-slate-950/85 border-b border-slate-200/70 dark:border-slate-800/70">
        <div className="max-w-[1600px] mx-auto grid grid-cols-[minmax(0,1fr)_auto] gap-3 sm:gap-4 items-center px-3 sm:px-5 h-14">
          <div className="flex items-center gap-2 min-w-0">
            <button aria-label="Exit test" onClick={onExit} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 transition">
              <ArrowLeft className="size-4" />
            </button>
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400 truncate">
                {EXAM_TEMPLATES.find((e) => e.id === test.exam)?.label} · {test.mode}
              </div>
              <div className="font-semibold truncate text-[13.5px] tracking-tight text-slate-900 dark:text-slate-100">
                {test.title}
              </div>
            </div>
            <div className="hidden md:flex items-center gap-2 pl-3 ml-1 border-l border-slate-200 dark:border-slate-800 min-w-[220px]">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                Question <span className="text-slate-900 dark:text-slate-100 font-semibold tabular-nums">{idx + 1}</span> of {test.questions.length}
              </div>
              <div className="relative h-1.5 flex-1 rounded-full bg-slate-100 dark:bg-slate-800/70 overflow-hidden min-w-[80px]">
                <div className="absolute inset-y-0 left-0 bg-emerald-400/70 rounded-full transition-[width] duration-500 ease-out" style={{ width: `${answeredPct}%` }} />
                <div className="absolute inset-y-0 left-0 bg-blue-600 dark:bg-blue-500 rounded-full transition-[width] duration-500 ease-out" style={{ width: `${progressPct}%` }} />
              </div>
              <span className="text-[11px] font-semibold tabular-nums text-slate-600 dark:text-slate-400 shrink-0">{answeredPct}%</span>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {!zenMode && (
              <div
                className={`hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono font-semibold tabular-nums text-[13px] border transition ${
                  timerTone === "danger"
                    ? `bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-200 border-rose-300 dark:border-rose-500/40 ${finalMinuteShake}`
                    : timerTone === "warn"
                    ? "bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-200 border-amber-300 dark:border-amber-500/40"
                    : "bg-slate-50 dark:bg-slate-900/70 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700"
                }`}
                aria-label={`Time remaining ${fmtTime(remaining)}`}
              >
                <Timer className={`size-3.5 ${timerTone === "danger" ? "animate-pulse" : ""}`} />
                {fmtTime(remaining)}
              </div>
            )}
            <div
              className={`hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-medium ${
                savedLabel.state === "saving"
                  ? "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-200"
                  : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
              }`}
              aria-live="polite"
              aria-label={savedLabel.aria}
            >
              {savedLabel.state === "saving" ? <Loader2 className="size-3 animate-spin" /> : <Check className="size-3" />}
              <span className="tabular-nums">{savedLabel.text}</span>
            </div>
            <div
              className={`hidden xl:inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-medium ${
                online ? "bg-slate-50 text-slate-600 dark:bg-slate-900/70 dark:text-slate-400" : "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"
              }`}
              aria-label={online ? "Online" : "Offline"}
            >
              <span className={`size-1.5 rounded-full ${online ? "bg-emerald-500" : "bg-rose-500"}`} />
              {online ? "Online" : "Offline"}
            </div>

            <div className="h-6 w-px bg-slate-200 dark:bg-slate-800 mx-1 hidden sm:block" />

            <HeaderIcon label="Question palette" onClick={() => setPaletteOpen(true)} className="lg:hidden"><ListChecks className="size-4" /></HeaderIcon>
            <HeaderIcon label={leftOpen ? "Hide navigator" : "Show navigator"} onClick={() => setLeftOpen((v) => !v)} className="hidden lg:inline-flex" active={leftOpen}><ListChecks className="size-4" /></HeaderIcon>
            <HeaderIcon label="Calculator (C)" onClick={() => setShowCalc((v) => !v)} active={showCalc}><Gauge className="size-4" /></HeaderIcon>
            <HeaderIcon label={fs ? "Exit fullscreen (F)" : "Fullscreen (F)"} onClick={() => setFs(!fs)}>{fs ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}</HeaderIcon>
            <HeaderIcon label={dark ? "Light mode" : "Dark mode"} onClick={() => setDark(!dark)}>{dark ? <Sun className="size-4" /> : <Moon className="size-4" />}</HeaderIcon>
            <HeaderIcon label={focusMode ? "Exit focus mode (Shift+F)" : "Focus mode (Shift+F)"} onClick={() => setFocusMode((v) => !v)} active={focusMode}><Eye className="size-4" /></HeaderIcon>
            <HeaderIcon label={zenMode ? "Exit zen mode (Z)" : "Zen mode (Z)"} onClick={() => setZenMode((v) => !v)} active={zenMode}><Sparkles className="size-4" /></HeaderIcon>
            <HeaderIcon label="Shortcuts (?)" onClick={() => setShowShortcuts(true)}><Keyboard className="size-4" /></HeaderIcon>

            <button
              onClick={submit}
              className="ml-1 hidden sm:inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold px-3.5 py-1.5 rounded-xl text-[13px] transition shadow-sm"
            >
              <Check className="size-4" /> Submit
            </button>
          </div>
        </div>

        {/* Mobile progress row */}
        <div className="md:hidden px-3 pb-2">
          <div className="flex items-center justify-between text-[11px] mb-1.5">
            <span className="font-medium tabular-nums text-slate-600 dark:text-slate-400">
              Q<span className="text-slate-900 dark:text-slate-100 font-semibold">{idx + 1}</span>/{test.questions.length}
            </span>
            <span className="tabular-nums text-slate-600 dark:text-slate-400">{answeredCount} answered · {answeredPct}%</span>
          </div>
          <div className="relative h-1.5 rounded-full bg-slate-100 dark:bg-slate-800/70 overflow-hidden">
            <div className="absolute inset-y-0 left-0 bg-emerald-400/70 rounded-full transition-[width] duration-500" style={{ width: `${answeredPct}%` }} />
            <div className="absolute inset-y-0 left-0 bg-blue-600 dark:bg-blue-500 rounded-full transition-[width] duration-500" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      </header>

      {/* BODY — three-column grid */}
      <div
        className="max-w-[1600px] mx-auto grid gap-4 px-3 sm:px-5 py-5 lg:py-6"
        style={{ gridTemplateColumns: getGridCols(focusMode, leftOpen, rightOpen, zenMode) }}
      >
        {/* LEFT: navigator */}
        {!focusMode && leftOpen && (
          <aside className="hidden lg:block">
            <div className="sticky top-[72px] rounded-3xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/60 backdrop-blur p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] max-h-[calc(100dvh-100px)] overflow-auto">
              <PaletteRail
                questions={test.questions} idx={idx} status={status} counts={counts}
                onGoto={goto} onJumpFirstUnanswered={jumpFirstUnanswered}
              />
            </div>
          </aside>
        )}

        {/* CENTER: question */}
        <main className="min-w-0">
          <article
            key={q.id}
            className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-8 lg:p-10 animate-fade-in"
          >
            {/* Meta strip */}
            <div className="flex items-center justify-between mb-6 gap-3 flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 text-[11px] font-semibold tabular-nums">Q{idx + 1}</span>
                {q.subject && <MetaChip>{q.subject}</MetaChip>}
                {q.topic && <MetaChip>{q.topic}</MetaChip>}
                <MetaChip>{QTYPE_META[q.type].short}</MetaChip>
                <span className={`inline-flex items-center h-6 px-2.5 rounded-full text-[11px] font-semibold capitalize ${
                  q.difficulty === "hard" ? "bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300" :
                  q.difficulty === "medium" ? "bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300" :
                  "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                }`}>{q.difficulty}</span>
                <MetaChip>+{q.marks} <span className="mx-1 opacity-40">/</span> −{q.negative}</MetaChip>
              </div>
              <div className="flex items-center gap-0.5">
                <ToolBtn onClick={() => setA({ bookmarked: !a.bookmarked })} label={a.bookmarked ? "Remove bookmark (B)" : "Bookmark (B)"} active={!!a.bookmarked}>
                  <Bookmark className={`size-4 ${a.bookmarked ? "fill-current" : ""}`} />
                </ToolBtn>
                <ToolBtn onClick={() => { navigator.clipboard?.writeText(q.prompt); toast.success("Copied question"); }} label="Copy question"><Copy className="size-4" /></ToolBtn>
                <ToolBtn onClick={() => toast.info("Reported — thanks!")} label="Report issue"><Flag className="size-4" /></ToolBtn>
              </div>
            </div>

            {/* Prompt */}
            <div className="prose prose-slate dark:prose-invert max-w-none whitespace-pre-wrap font-medium text-[16px] sm:text-[17px] leading-[1.75] tracking-[-0.003em] text-slate-900 dark:text-slate-100">
              {q.prompt}
            </div>

            {/* Options */}
            <div className="mt-8">
              <QuestionInput q={q} a={a} setA={setA} />
            </div>

            {/* Confidence */}
            {(q.options || q.type === "match") && !zenMode && (
              <div className="mt-8 flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Brain className="size-3.5" /> Confidence
                </span>
                {(["low","med","high"] as const).map((c) => {
                  const on = a.confidence === c;
                  const label = c === "low" ? "Guessed" : c === "med" ? "Unsure" : "Confident";
                  return (
                    <button
                      key={c}
                      onClick={() => setA({ confidence: on ? undefined : c })}
                      className={`text-xs font-medium px-3 py-1.5 rounded-full border transition ${
                        on
                          ? c === "high" ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                            : c === "med" ? "border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
                            : "border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
                          : "border-slate-200 dark:border-slate-700 hover:border-blue-300 text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Notes */}
            {!zenMode && (
              <details className="mt-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 open:bg-slate-50 dark:open:bg-slate-900/50">
                <summary className="text-xs text-slate-600 dark:text-slate-400 cursor-pointer px-4 py-2.5 select-none flex items-center gap-2">
                  <FileText className="size-3.5" /> Personal note{a.note ? " · saved" : ""}
                </summary>
                <textarea
                  value={a.note || ""} onChange={(e) => setA({ note: e.target.value })}
                  placeholder="Jot down a hint or doubt for review later…"
                  className="w-full p-4 rounded-b-2xl border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  rows={2}
                />
              </details>
            )}
          </article>
        </main>

        {/* RIGHT: intelligence */}
        {!focusMode && !zenMode && rightOpen && (
          <aside className="hidden xl:block">
            <div className="sticky top-[72px] max-h-[calc(100dvh-100px)] overflow-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/60 backdrop-blur p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <IntelligencePanel
                test={test}
                answers={answers}
                elapsed={elapsed}
                remaining={remaining}
                idx={idx}
                onClose={() => setRightOpen(false)}
              />
            </div>
          </aside>
        )}
      </div>

      {/* STICKY BOTTOM NAV */}
      <div className="sticky bottom-0 z-30 border-t border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-slate-950/90 backdrop-blur-xl">
        <div className="max-w-[1600px] mx-auto grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 sm:px-5 py-2.5">
          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
            <NavBtn onClick={() => goto(idx - 1)} disabled={idx === 0} label="Previous (P / ←)">
              <ChevronLeft className="size-4" /><span className="hidden sm:inline">Previous</span>
            </NavBtn>
            <NavBtn
              onClick={() => setAnswers((c) => { const n = { ...c }; const cur = { ...(n[q.id] || {}) }; delete cur.selected; delete cur.text; n[q.id] = { ...cur, visited: true }; return n; })}
              label="Clear response"
            >
              <X className="size-4" /><span className="hidden sm:inline">Clear</span>
            </NavBtn>
            <NavBtn
              onClick={() => setA({ marked: !a.marked })}
              label="Mark for review (R)"
              className={a.marked ? "bg-amber-500 text-white border-amber-500 hover:bg-amber-500" : ""}
            >
              <Flag className="size-4" /><span className="hidden sm:inline">{a.marked ? "Marked" : "Mark for review"}</span>
            </NavBtn>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <NavBtn onClick={submit} label="Submit section" className="hidden sm:inline-flex border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-500/10">
              Submit section
            </NavBtn>
            <button
              onClick={() => goto(idx + 1)}
              disabled={idx === test.questions.length - 1}
              className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-40 flex items-center gap-1.5 text-[13px] font-semibold transition shadow-sm"
            >
              <span className="hidden sm:inline">Save & Next</span>
              <span className="sm:hidden">Next</span>
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Floating panel toggles */}
      {!focusMode && !zenMode && !rightOpen && (
        <button
          onClick={() => setRightOpen(true)}
          className="hidden xl:inline-flex fixed right-0 top-1/2 -translate-y-1/2 z-30 flex-col items-center gap-1 px-2 py-3 rounded-l-xl bg-white dark:bg-slate-900 border border-r-0 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-blue-600 shadow-md transition"
          aria-label="Show intelligence panel"
        >
          <TrendingUp className="size-4" />
        </button>
      )}

      {/* Calculator overlay */}
      {showCalc && <CalcOverlay onClose={() => setShowCalc(false)} />}

      {/* Mobile palette drawer */}
      {paletteOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-sm animate-fade-in" onClick={() => setPaletteOpen(false)}>
          <div className="absolute right-0 top-0 h-full w-[22rem] max-w-[88vw] bg-white dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col animate-slide-in-right" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800 sticky top-0 bg-white dark:bg-slate-950 z-10">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Question palette</div>
                <div className="font-semibold text-sm tabular-nums">{answeredCount}/{test.questions.length} answered</div>
              </div>
              <button aria-label="Close palette" onClick={() => setPaletteOpen(false)} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"><X className="size-4" /></button>
            </div>
            <div className="p-4 overflow-auto flex-1">
              <PaletteRail
                questions={test.questions} idx={idx} status={status} counts={counts}
                onGoto={goto} onJumpFirstUnanswered={jumpFirstUnanswered}
              />
            </div>
            <div className="p-3 border-t border-slate-200 dark:border-slate-800 sticky bottom-0 bg-white dark:bg-slate-950">
              <button onClick={() => { setPaletteOpen(false); submit(); }} className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm inline-flex items-center justify-center gap-1.5">
                <Check className="size-4" /> Submit exam
              </button>
            </div>
          </div>
        </div>
      )}

      {showShortcuts && <ShortcutsDialog onClose={() => setShowShortcuts(false)} />}
      {showSubmitDialog && (
        <SubmitDialog
          test={test} counts={counts} answeredCount={answeredCount}
          remaining={remaining} elapsed={elapsed}
          onCancel={() => setShowSubmitDialog(false)} onConfirm={confirmSubmit}
        />
      )}
      {submitStage !== null && <SubmitOverlay stage={submitStage} />}
    </div>
  );
}

function savedLabelFor(savedAt: number, _tick: number): { state: "saved" | "saving"; text: string; aria: string } {
  const secs = Math.max(0, Math.floor((Date.now() - savedAt) / 1000));
  if (secs < 2) return { state: "saving", text: "Saving…", aria: "Saving your progress" };
  if (secs < 5) return { state: "saved", text: "Saved just now", aria: "Saved just now" };
  if (secs < 60) return { state: "saved", text: `Saved ${secs}s ago`, aria: `Saved ${secs} seconds ago` };
  const mins = Math.floor(secs / 60);
  return { state: "saved", text: `Saved ${mins}m ago`, aria: `Saved ${mins} minutes ago` };
}

function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  const rows: { keys: string[]; label: string; disabled?: boolean }[] = [
    { keys: ["→", "n"], label: "Next question" },
    { keys: ["←", "p"], label: "Previous question" },
    { keys: ["1", "9"], label: "Pick option (1–9)" },
    { keys: ["m"], label: "Mark for review" },
    { keys: ["?"], label: "Open this help" },
    { keys: ["f"], label: "Toggle fullscreen", disabled: true },
    { keys: ["b"], label: "Bookmark question", disabled: true },
  ];
  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in" onClick={onClose}>
      <div className="bg-card border border-border rounded-2xl p-5 max-w-md w-full shadow-2xl animate-scale-in" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-heading font-semibold text-base">Keyboard shortcuts</h3>
            <p className="text-[11px] text-muted-foreground">Move faster without your mouse.</p>
          </div>
          <button aria-label="Close" onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted"><X className="size-4" /></button>
        </div>
        <ul className="grid grid-cols-1 gap-2">
          {rows.map((r) => (
            <li key={r.label} className={`flex items-center justify-between gap-3 rounded-xl border border-border p-2.5 ${r.disabled ? "opacity-55" : "bg-muted/30"}`}>
              <span className="text-sm font-medium flex items-center gap-2">
                {r.label}
                {r.disabled && <span className="text-[9px] uppercase tracking-widest text-muted-foreground bg-muted rounded px-1.5 py-0.5">Soon</span>}
              </span>
              <span className="flex items-center gap-1 shrink-0">
                {r.keys.map((k, i) => (
                  <span key={i} className="flex items-center gap-1">
                    {i > 0 && <span className="text-[10px] text-muted-foreground">/</span>}
                    <kbd className="min-w-[28px] px-2 py-1 text-center rounded-md border border-border bg-background text-[11px] font-mono font-semibold shadow-sm">{k}</kbd>
                  </span>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function SubmitDialog({
  test, counts, answeredCount, remaining, elapsed, onCancel, onConfirm,
}: {
  test: MockTest;
  counts: Record<string, number>;
  answeredCount: number;
  remaining: number;
  elapsed: number;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const skipped = counts["not-visited"] + counts["visited"];
  const marked = counts["marked"] + counts["answered-marked"];
  const total = test.questions.length;
  return (
    <div className="fixed inset-0 z-[55] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in" onClick={onCancel}>
      <div className="bg-card border border-border rounded-3xl max-w-lg w-full shadow-2xl animate-scale-in overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="p-6 border-b border-border">
          <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Submit exam</div>
          <h3 className="font-heading text-xl font-semibold mt-1 tracking-tight">{test.title}</h3>
          <p className="text-sm text-muted-foreground mt-1">Once you submit, your answers are final and cannot be changed.</p>
        </div>
        <div className="p-6 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <SubmitStat label="Answered" value={answeredCount} total={total} tone="ok" />
          <SubmitStat label="Skipped" value={skipped} total={total} tone="warn" />
          <SubmitStat label="Marked" value={marked} total={total} tone="info" />
          <SubmitStat label="Total" value={total} total={total} />
        </div>
        <div className="px-6 pb-2 grid grid-cols-2 gap-2.5 text-sm">
          <div className="rounded-xl border border-border p-3">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Time used</div>
            <div className="font-mono font-semibold tabular-nums mt-0.5">{fmtTime(elapsed)}</div>
          </div>
          <div className="rounded-xl border border-border p-3">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Time remaining</div>
            <div className="font-mono font-semibold tabular-nums mt-0.5">{fmtTime(remaining)}</div>
          </div>
        </div>
        {skipped > 0 && (
          <div className="mx-6 my-3 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200 px-3 py-2 text-xs flex items-start gap-2">
            <AlertCircle className="size-4 mt-0.5 shrink-0" />
            <span>You still have <b>{skipped}</b> unanswered {skipped === 1 ? "question" : "questions"}. You can review before finishing.</span>
          </div>
        )}
        <div className="p-4 border-t border-border bg-muted/30 flex flex-col-reverse sm:flex-row gap-2 justify-end">
          <button onClick={onCancel} className="h-11 px-4 rounded-xl border border-border font-semibold text-sm hover:bg-muted transition">
            Continue reviewing
          </button>
          <button onClick={onConfirm} className="h-11 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-900 font-semibold text-sm inline-flex items-center justify-center gap-1.5 transition shadow-sm">
            <Check className="size-4" /> Finish exam
          </button>
        </div>
      </div>
    </div>
  );
}

function SubmitStat({ label, value, total, tone }: { label: string; value: number; total: number; tone?: "ok" | "warn" | "info" }) {
  const cls =
    tone === "ok" ? "text-emerald-600 dark:text-emerald-400" :
    tone === "warn" ? "text-amber-600 dark:text-amber-400" :
    tone === "info" ? "text-indigo-600 dark:text-indigo-400" :
    "text-foreground";
  return (
    <div className="rounded-xl border border-border p-3 bg-background">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className={`font-heading text-lg font-semibold tabular-nums mt-0.5 ${cls}`}>{value}<span className="text-muted-foreground text-xs font-normal">/{total}</span></div>
    </div>
  );
}

function NbmAction({ icon: Icon, label, onClick, to, primary }: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick?: () => void;
  to?: string;
  primary?: boolean;
}) {
  const cls = `group h-auto min-h-[76px] w-full rounded-2xl border p-3 flex flex-col items-start gap-1.5 text-left transition-all hover:-translate-y-[1px] hover:shadow-sm ${
    primary
      ? "bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-600"
      : "bg-card/70 hover:bg-card border-border"
  }`;
  const inner = (
    <>
      <span className={`size-8 rounded-xl grid place-items-center ${primary ? "bg-white/15" : "bg-indigo-500/10 text-indigo-600 dark:text-indigo-300"}`}>
        <Icon className="size-4" />
      </span>
      <span className="text-[13px] font-semibold leading-tight">{label}</span>
    </>
  );
  if (to) return <Link to={to} className={cls}>{inner}</Link>;
  return <button type="button" onClick={onClick} className={cls}>{inner}</button>;
}




function PaletteRail({
  questions, idx, status, counts, onGoto, onJumpFirstUnanswered,
}: {
  questions: MockTest["questions"]; idx: number;
  status: (id: string) => string;
  counts: Record<string, number>;
  onGoto: (i: number) => void;
  onJumpFirstUnanswered: () => void;
}) {
  const legends: { key: string; label: string; className: string }[] = [
    { key: "answered",         label: "Answered",       className: "bg-emerald-500" },
    { key: "marked",           label: "Marked",         className: "bg-violet-500" },
    { key: "answered-marked",  label: "Ans + Marked",   className: "bg-amber-500" },
    { key: "visited",          label: "Not answered",   className: "bg-rose-500/70" },
    { key: "not-visited",      label: "Not visited",    className: "bg-muted border border-border" },
  ];
  const cellClass = (s: string, current: boolean) => {
    const base = "aspect-square rounded-md text-xs font-semibold flex items-center justify-center transition active:scale-95 tabular-nums";
    const ring = current ? " ring-2 ring-offset-1 ring-offset-card ring-indigo-500" : "";
    const color =
      s === "answered" ? " bg-emerald-500 text-white" :
      s === "marked" ? " bg-violet-500 text-white" :
      s === "answered-marked" ? " bg-amber-500 text-white" :
      s === "visited" ? " bg-rose-500/80 text-white" :
      " bg-muted text-foreground hover:bg-muted/70";
    return base + color + ring;
  };
  return (
    <div className="space-y-3">
      <div>
        <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">Legend</div>
        <ul className="grid grid-cols-1 gap-1 text-[11px]">
          {legends.map((l) => (
            <li key={l.key} className="flex items-center gap-2">
              <span className={`size-3 rounded ${l.className}`} />
              <span className="text-muted-foreground">{l.label}</span>
              <span className="ml-auto tabular-nums text-muted-foreground">{counts[l.key] || 0}</span>
            </li>
          ))}
        </ul>
      </div>
      <button onClick={onJumpFirstUnanswered} className="w-full text-xs font-semibold px-2 py-1.5 rounded-lg border border-border hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition inline-flex items-center gap-1 justify-center">
        <Eye className="size-3.5" /> Jump to first blank
      </button>
      <div className="grid grid-cols-6 gap-1" role="listbox" aria-label="Question palette">
        {questions.map((q, i) => {
          const s = status(q.id);
          const cur = i === idx;
          return (
            <button
              key={q.id}
              onClick={() => onGoto(i)}
              className={cellClass(s, cur)}
              aria-label={`Question ${i + 1}, ${s.replace("-", " ")}`}
              aria-current={cur ? "true" : undefined}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SubmitOverlay({ stage }: { stage: 0 | 1 | 2 }) {
  const beats = [
    { icon: Loader2, label: "Submitting attempt", tone: "text-indigo-300" },
    { icon: Brain,   label: "Analysing your answers", tone: "text-emerald-300" },
    { icon: Sparkles,label: "Preparing feedback", tone: "text-fuchsia-300" },
  ];
  return (
    <div className="fixed inset-0 z-[60] bg-slate-950/95 backdrop-blur-md flex items-center justify-center p-6">
      <div className="max-w-md w-full text-center text-slate-100">
        <div className="relative mx-auto size-20 mb-6">
          <div className="absolute inset-0 rounded-full border-2 border-slate-700" />
          <div className="absolute inset-0 rounded-full border-2 border-indigo-400 border-t-transparent animate-spin" />
        </div>
        <ul className="space-y-3">
          {beats.map((b, i) => {
            const Icon = b.icon;
            const done = i < stage;
            const active = i === stage;
            return (
              <li key={i} className={`flex items-center gap-3 px-4 py-2 rounded-xl border transition ${active ? "border-indigo-500/50 bg-indigo-500/10" : done ? "border-emerald-500/40 bg-emerald-500/5" : "border-slate-800"}`}>
                {done ? <Check className="size-4 text-emerald-400 shrink-0" /> : <Icon className={`size-4 shrink-0 ${active ? b.tone + " animate-pulse" : "text-slate-600"}`} />}
                <span className={`text-sm ${done || active ? "text-slate-100" : "text-slate-500"}`}>{b.label}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function QuestionInput({
  q, a, setA,
}: { q: MockTest["questions"][number]; a: MockAnswerState; setA: (p: Partial<MockAnswerState>) => void }) {
  if (q.type === "mcq_multi") {
    const sel = Array.isArray(a.selected) ? (a.selected as string[]) : [];
    return (
      <div className="space-y-2.5">
        {q.options?.map((o, i) => {
          const on = sel.includes(o);
          const letter = String.fromCharCode(65 + i);
          return (
            <label key={o} className={`group flex items-start gap-3 p-4 rounded-2xl border cursor-pointer transition-all duration-150 hover:-translate-y-[1px] hover:shadow-sm ${on ? "border-indigo-500 bg-indigo-50/80 dark:bg-indigo-950/40 ring-2 ring-indigo-500/25" : "border-border hover:border-indigo-300 dark:hover:border-indigo-700 bg-card"}`}>
              <input type="checkbox" className="sr-only" checked={on} onChange={() => setA({ selected: on ? sel.filter((x) => x !== o) : [...sel, o] })} />
              <span className={`grid place-items-center size-8 rounded-lg text-xs font-bold shrink-0 transition ${on ? "bg-indigo-600 text-white shadow-sm" : "bg-muted text-muted-foreground group-hover:bg-indigo-50 group-hover:text-indigo-700 dark:group-hover:bg-indigo-950/60 dark:group-hover:text-indigo-300"}`}>
                {on ? <Check className="size-4" /> : letter}
              </span>
              <span className="text-[15px] leading-relaxed pt-0.5">{o}</span>
            </label>
          );
        })}
      </div>
    );
  }
  if (q.options) {
    return (
      <div className="space-y-2.5">
        {q.options.map((o, i) => {
          const on = a.selected === o;
          const letter = String.fromCharCode(65 + i);
          return (
            <label key={o} className={`group flex items-start gap-3 p-4 rounded-2xl border cursor-pointer transition-all duration-150 hover:-translate-y-[1px] hover:shadow-sm ${on ? "border-indigo-500 bg-indigo-50/80 dark:bg-indigo-950/40 ring-2 ring-indigo-500/25" : "border-border hover:border-indigo-300 dark:hover:border-indigo-700 bg-card"}`}>
              <input type="radio" className="sr-only" name={q.id} checked={on} onChange={() => setA({ selected: o })} />
              <span className={`grid place-items-center size-8 rounded-lg text-xs font-bold shrink-0 transition ${on ? "bg-indigo-600 text-white shadow-sm" : "bg-muted text-muted-foreground group-hover:bg-indigo-50 group-hover:text-indigo-700 dark:group-hover:bg-indigo-950/60 dark:group-hover:text-indigo-300"}`}>
                {on ? <Check className="size-4" /> : letter}
              </span>
              <span className="text-[15px] leading-relaxed pt-0.5">{o}</span>
            </label>
          );
        })}
      </div>
    );
  }
  if (q.type === "match" && q.pairs) {
    const sel = Array.isArray(a.selected) ? (a.selected as string[]) : q.pairs.map(() => "");
    const rights = q.pairs.map((p) => p.right);
    return (
      <div className="space-y-2">
        {q.pairs.map((p, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="text-sm font-medium flex-1">{p.left}</span>
            <select value={sel[i] || ""} onChange={(e) => { const n = [...sel]; n[i] = e.target.value; setA({ selected: n }); }}
              className="px-3 py-2 rounded-lg border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40">
              <option value="">— pick —</option>
              {rights.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
        ))}
      </div>
    );
  }
  return (
    <textarea
      value={a.text || ""} onChange={(e) => setA({ text: e.target.value })}
      placeholder="Type your answer…"
      className="w-full p-3 rounded-xl border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
      rows={q.type === "long" ? 6 : 2}
    />
  );
}

function fmtTime(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}

/* =============================== RESULTS =============================== */

function Results({
  test, attempt, allAttempts, onBack, onRetry, onRecovery,
}: { test: MockTest; attempt: MockAttempt; allAttempts: MockAttempt[]; onBack: () => void; onRetry: () => void; onRecovery: () => void }) {
  const pct = attempt.maxScore ? Math.round((Math.max(0, attempt.score || 0) / attempt.maxScore) * 100) : 0;
  const answered = (attempt.correct || 0) + (attempt.wrong || 0);
  const speed = answered ? Math.round((attempt.durationUsedSec || 0) / answered) : 0;

  const bySubject = group(test.questions, (q) => q.subject || "General", attempt);
  const byTopic = group(test.questions, (q) => q.topic || "—", attempt);
  const byDiff = group(test.questions, (q) => q.difficulty, attempt);

  // Deep analytics (pace, time, confidence, weak/strong topics, priority)
  const report = useMemo(() => recoveryFor(test, attempt), [test, attempt]);
  const { pace, timeMgmt, confidenceCal, weakTopics, strongTopics, priority, wrong } = report;

  const r = 62, c = 2 * Math.PI * r;
  const off = c - (pct / 100) * c;
  const scoreTone = pct >= 70 ? "text-emerald-400" : pct >= 40 ? "text-amber-400" : "text-rose-400";
  const nextMove =
    weakTopics[0]
      ? `Start with ${weakTopics[0].key} — accuracy ${weakTopics[0].accuracy}%. A focused 20-minute revision closes most of the gap.`
      : pct >= 80
        ? "Solid attempt. Move up one difficulty level or try a mixed-topic mock next."
        : "Retry the wrong questions in Recovery mode to lock in corrections.";

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 sm:flex sm:flex-wrap sm:justify-between">
        <div className="flex min-w-0 items-center gap-2">
          <button aria-label="Back" onClick={onBack} className="p-2 rounded-lg hover:bg-muted shrink-0"><ArrowLeft className="size-4" /></button>
          <h1 className="truncate font-heading text-xl sm:text-2xl font-semibold tracking-tight">Results</h1>
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button onClick={onRecovery} className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-xl font-semibold transition dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white">
            <Sparkles className="size-4" /> Recovery plan
          </button>
          <button onClick={onRetry} className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl font-semibold transition">
            <Play className="size-4" /> Retry test
          </button>
        </div>
      </div>

      {/* Score hero */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-800/60 bg-slate-950 text-slate-100 p-6 md:p-8">
        <div aria-hidden className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-400/70 to-transparent" />
        <div className="grid md:grid-cols-[auto_1fr] gap-8 items-center">
          <div className="relative shrink-0 mx-auto">
            <svg width="160" height="160" viewBox="0 0 160 160" aria-hidden>
              <circle cx="80" cy="80" r={r} strokeWidth="12" className="fill-none stroke-slate-800" />
              <circle cx="80" cy="80" r={r} strokeWidth="12" strokeLinecap="round"
                className={`fill-none ${pct >= 70 ? "stroke-emerald-400" : pct >= 40 ? "stroke-amber-400" : "stroke-rose-400"} transition-[stroke-dashoffset] duration-1000`}
                style={{ strokeDasharray: c, strokeDashoffset: off, transform: "rotate(-90deg)", transformOrigin: "80px 80px" }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <div className={`text-4xl font-semibold tabular-nums ${scoreTone}`}>{pct}%</div>
              <div className="text-[10px] uppercase tracking-widest text-slate-400">Score</div>
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400 truncate">{test.title}</div>
            <div className="text-2xl md:text-3xl font-semibold tabular-nums mt-1">{attempt.score} <span className="text-slate-500 text-xl">/ {attempt.maxScore}</span> <span className="text-sm text-slate-400 font-normal">marks</span></div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-5">
              <Pill label="Correct"  value={attempt.correct} tone="ok" />
              <Pill label="Wrong"    value={attempt.wrong} tone="err" />
              <Pill label="Skipped"  value={attempt.skipped} />
              <Pill label="Negative" value={`−${attempt.negative}`} tone="warn" />
              <Pill label="Accuracy" value={`${attempt.accuracy}%`} />
              <Pill label="Speed"    value={`${speed}s / q`} />
              <Pill label="Readiness" value={`${report.readiness}%`} tone="ok" />
              <Pill label="Time"     value={fmtTime(attempt.durationUsedSec || 0)} />
            </div>
          </div>
        </div>
      </section>

      <AchievementBar test={test} attempt={attempt} all={allAttempts} />

      {/* Exam Intelligence — premium mentor report */}
      <ExamIntelligenceReport
        test={test}
        attempt={attempt}
        allTests={[test]}
        allAttempts={allAttempts}
        onRetry={onRetry}
        onAdaptive={onRecovery}
      />

      <RamanMemory test={test} attempt={attempt} all={allAttempts} />

      {/* Next best move — AI coaching panel */}
      <section className="rounded-3xl border border-indigo-200 dark:border-indigo-900/60 bg-gradient-to-br from-indigo-50/80 to-fuchsia-50/40 dark:from-indigo-950/40 dark:to-fuchsia-950/20 p-5 md:p-6">
        <div className="flex items-start gap-4">
          <div className="size-11 rounded-2xl bg-indigo-600 text-white grid place-items-center shrink-0 shadow-sm"><Sparkles className="size-5" /></div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-indigo-700 dark:text-indigo-300">Your next best move</div>
            <p className="mt-1 text-base font-medium leading-relaxed">{nextMove}</p>
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
              <NbmAction icon={Brain}     label="Recovery plan"     onClick={onRecovery} primary />
              <NbmAction icon={Play}      label="Retake weak topics" onClick={onRetry} />
              <NbmAction icon={BookOpen}  label="Generate notes"     to="/ai/notes" />
              <NbmAction icon={Layers}    label="Flashcards"         to="/ai/flashcards-studio" />
              <NbmAction icon={MessageSquare} label="Ask Raman"      to="/ai/nova" />
            </div>
          </div>
        </div>
      </section>


      {/* Intelligence grid: Pace · Time · Confidence */}
      <div className="grid md:grid-cols-3 gap-4">
        <AnalyticsCard icon={Gauge} title="Pace" tone={pace.pace === "on-track" ? "ok" : pace.pace === "behind" ? "warn" : "info"}>
          <div className="text-2xl font-semibold tabular-nums">{pace.avgSecPerAnswered}s <span className="text-sm text-muted-foreground font-normal">/ q</span></div>
          <div className="text-xs text-muted-foreground mt-0.5">Ideal ≈ {pace.idealSecPerQ}s · {pace.pace === "behind" ? `${pace.paceDeltaPct}% slower` : pace.pace === "ahead" ? `${Math.abs(pace.paceDeltaPct)}% faster` : "on target"}</div>
          <div className="mt-3 text-xs">
            {pace.finishedEarlyMin > 0
              ? <>Finished with <b>{pace.finishedEarlyMin} min</b> to spare.</>
              : <>Used <b>{pace.usedPct}%</b> of allotted time.</>}
          </div>
        </AnalyticsCard>

        <AnalyticsCard icon={Timer} title="Time management" tone={timeMgmt.timeOnWrongSec > timeMgmt.timeOnCorrectSec ? "warn" : "ok"}>
          <div className="grid grid-cols-3 gap-2 text-center">
            <TimeStat label="Quick wins" value={timeMgmt.quickWins} tone="ok" />
            <TimeStat label="Rushed" value={timeMgmt.rushedCount} tone="warn" />
            <TimeStat label="Overthought" value={timeMgmt.overthoughtCount} tone="info" />
          </div>
          {timeMgmt.insights[0] && (
            <div className="mt-3 text-xs text-muted-foreground line-clamp-3">{timeMgmt.insights[0]}</div>
          )}
        </AnalyticsCard>

        <AnalyticsCard icon={Brain} title="Confidence calibration" tone={confidenceCal.overconfidenceGap >= 30 ? "warn" : "ok"}>
          <div className="text-2xl font-semibold tabular-nums">{confidenceCal.calibrationScore}<span className="text-sm text-muted-foreground font-normal"> / 100</span></div>
          <div className="mt-2 space-y-1">
            {confidenceCal.buckets.filter((b) => b.count > 0 && b.level !== "unmarked").map((b) => (
              <div key={b.level} className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">{b.label}</span>
                <span className="tabular-nums font-medium">{b.correct}/{b.count} · {b.accuracy}%</span>
              </div>
            ))}
          </div>
          <div className="mt-2 text-xs text-muted-foreground line-clamp-2">{confidenceCal.note}</div>
        </AnalyticsCard>
      </div>

      {/* Topic mastery + personalised priority */}
      <div className="grid lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-4">
        <div className="p-6 rounded-3xl bg-card border border-border">
          <div className="flex items-center gap-2 mb-3">
            <Target className="size-4 text-indigo-500" />
            <h3 className="font-heading font-semibold">Topic mastery</h3>
          </div>
          {byTopic.length === 0 ? (
            <p className="text-sm text-muted-foreground">No topic data.</p>
          ) : (
            <div className="space-y-2.5">
              {byTopic
                .slice()
                .sort((a, b) => (a.c / Math.max(1, a.t)) - (b.c / Math.max(1, b.t)))
                .map((r) => {
                  const p = r.t ? Math.round((r.c / r.t) * 100) : 0;
                  const band = p >= 80 ? "Mastered" : p >= 60 ? "Developing" : p >= 30 ? "Shaky" : "Weak";
                  return (
                    <div key={r.k}>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="font-medium truncate pr-2">{r.k} <span className="text-[10px] uppercase tracking-wider text-muted-foreground ml-1">{band}</span></span>
                        <span className="text-muted-foreground tabular-nums shrink-0">{r.c}/{r.t} · {p}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-muted overflow-hidden">
                        <div className={`h-full transition-all duration-700 ${p >= 70 ? "bg-emerald-500" : p >= 40 ? "bg-amber-500" : "bg-rose-500"}`} style={{ width: `${p}%` }} />
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>

        <div className="p-6 rounded-3xl bg-card border border-border">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="size-4 text-indigo-500" />
            <h3 className="font-heading font-semibold">Personalised revision plan</h3>
          </div>
          {priority.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing to fix — try a harder mock next.</p>
          ) : (
            <ol className="space-y-2.5">
              {priority.map((p, i) => (
                <li key={p.topic} className="flex items-start gap-3 rounded-2xl border border-border p-3">
                  <span className="size-7 rounded-full bg-indigo-600 text-white text-xs font-bold grid place-items-center shrink-0">{i + 1}</span>
                  <div className="min-w-0">
                    <div className="font-medium truncate">{p.topic}</div>
                    <div className="text-xs text-muted-foreground">{p.reason} · {p.effort}</div>
                  </div>
                </li>
              ))}
            </ol>
          )}
          {strongTopics.length > 0 && (
            <div className="mt-4 pt-4 border-t border-border">
              <div className="text-[11px] uppercase tracking-widest text-muted-foreground mb-1.5">Keep warm</div>
              <div className="flex flex-wrap gap-1.5">
                {strongTopics.slice(0, 5).map((t) => (
                  <span key={t.key} className="text-xs px-2 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300">{t.key} · {t.accuracy}%</span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Secondary breakdowns */}
      <div className="grid md:grid-cols-2 gap-4">
        <Breakdown title="By subject" rows={bySubject} />
        <Breakdown title="By difficulty" rows={byDiff} />
      </div>

      {/* Mistake analysis */}
      <div className="p-6 rounded-3xl bg-card border border-border">
        <div className="flex items-center gap-2 mb-3">
          <AlertCircle className="size-4 text-rose-500" />
          <h3 className="font-heading font-semibold">Mistake analysis</h3>
          <span className="text-xs text-muted-foreground ml-1">{wrong.length} to review</span>
        </div>
        {wrong.length === 0 ? (
          <p className="text-sm text-muted-foreground">No wrong answers — clean sweep.</p>
        ) : (
          <div className="space-y-2">
            {wrong.slice(0, 8).map((w) => (
              <div key={w.question.id} className="rounded-2xl border border-border p-3 bg-muted/20">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {QTYPE_META[w.question.type].short} · {w.question.difficulty} · {w.question.topic || "—"} · −{w.marksLost} marks
                </div>
                <div className="font-medium mt-0.5 line-clamp-2">{w.question.prompt}</div>
                <div className="grid sm:grid-cols-2 gap-1 mt-2 text-xs">
                  <div><span className="text-muted-foreground">Yours:</span> <span className="text-rose-600 dark:text-rose-400 font-medium">{w.studentAnswer || "—"}</span></div>
                  <div><span className="text-muted-foreground">Correct:</span> <span className="text-emerald-600 dark:text-emerald-400 font-medium">{w.correctAnswer}</span></div>
                </div>
                {w.question.explanation && (
                  <div className="text-xs text-muted-foreground italic border-l-2 border-indigo-400 pl-3 mt-2">{w.question.explanation}</div>
                )}
              </div>
            ))}
            {wrong.length > 8 && (
              <button onClick={onRecovery} className="w-full text-sm font-semibold text-indigo-600 dark:text-indigo-400 py-2 hover:underline">
                See all {wrong.length} in recovery plan →
              </button>
            )}
          </div>
        )}
      </div>

      <ExamReplay test={test} attempt={attempt} />

      {/* AI Review — deterministic insight engine + coaching layer */}
      <AIReviewPanel
        tests={[test]}
        attempts={allAttempts.filter((a) => a.testId === test.id)}
        continueId={null}
      />

      {/* Deep review cards */}
      <ReviewCards test={test} attempt={attempt} />

    </div>
  );
}

function AnalyticsCard({
  icon: Icon, title, tone = "info", children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  tone?: "ok" | "warn" | "info";
  children: React.ReactNode;
}) {
  const ring =
    tone === "ok" ? "border-emerald-200 dark:border-emerald-900/60" :
    tone === "warn" ? "border-amber-200 dark:border-amber-900/60" :
    "border-border";
  const dot =
    tone === "ok" ? "text-emerald-500" :
    tone === "warn" ? "text-amber-500" :
    "text-indigo-500";
  return (
    <div className={`p-5 rounded-3xl bg-card border ${ring}`}>
      <div className="flex items-center gap-2 mb-2">
        <Icon className={`size-4 ${dot}`} />
        <div className="text-[11px] uppercase tracking-widest font-semibold text-muted-foreground">{title}</div>
      </div>
      {children}
    </div>
  );
}

function TimeStat({ label, value, tone }: { label: string; value: number; tone: "ok" | "warn" | "info" }) {
  const cls =
    tone === "ok" ? "text-emerald-600 dark:text-emerald-400" :
    tone === "warn" ? "text-amber-600 dark:text-amber-400" :
    "text-indigo-600 dark:text-indigo-400";
  return (
    <div>
      <div className={`text-lg font-semibold tabular-nums ${cls}`}>{value}</div>
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
    </div>
  );
}


function Pill({ label, value, tone }: { label: string; value: any; tone?: "ok" | "err" | "warn" }) {
  const toneCls =
    tone === "ok"   ? "bg-emerald-500/15 border-emerald-400/30" :
    tone === "err"  ? "bg-rose-500/15 border-rose-400/30" :
    tone === "warn" ? "bg-amber-500/15 border-amber-400/30" :
                      "bg-slate-800/60 border-slate-700";
  return (
    <div className={`px-3 py-2 rounded-xl border ${toneCls}`}>
      <div className="text-[10px] uppercase tracking-widest text-slate-400">{label}</div>
      <div className="font-semibold tabular-nums">{value}</div>
    </div>
  );
}

function Breakdown({ title, rows }: { title: string; rows: { k: string; c: number; t: number }[] }) {
  return (
    <div className="p-6 rounded-3xl bg-card border border-border">
      <h3 className="font-heading font-semibold mb-3">{title}</h3>
      {rows.length === 0 ? <p className="text-sm text-muted-foreground">No data.</p> : (
        <div className="space-y-2.5">
          {rows.map((r) => {
            const pct = r.t ? Math.round((r.c / r.t) * 100) : 0;
            return (
              <div key={r.k}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="font-medium truncate pr-2">{r.k}</span>
                  <span className="text-muted-foreground tabular-nums shrink-0">{r.c}/{r.t} · {pct}%</span>
                </div>
                <div className="h-2 rounded-full bg-muted overflow-hidden">
                  <div className={`h-full transition-all duration-700 ${pct >= 70 ? "bg-emerald-500" : pct >= 40 ? "bg-amber-500" : "bg-rose-500"}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function group(qs: MockTest["questions"], by: (q: MockTest["questions"][number]) => string, attempt: MockAttempt) {
  const map = new Map<string, { c: number; t: number }>();
  for (const q of qs) {
    const k = by(q);
    const cur = map.get(k) || { c: 0, t: 0 };
    cur.t++;
    const a = attempt.answers[q.id];
    if (a) {
      const stu = a.selected !== undefined ? (Array.isArray(a.selected) ? a.selected.join(", ") : String(a.selected)) : (a.text || "");
      const ans = Array.isArray(q.answer) ? q.answer.join(", ") : String(q.answer);
      if (stu && normalizeEq(stu, ans)) cur.c++;
    }
    map.set(k, cur);
  }
  return Array.from(map.entries()).map(([k, v]) => ({ k, ...v }));
}

function normalizeEq(a: string, b: string) {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

type ReviewFilter = "all" | "wrong" | "skipped" | "correct" | "bookmarked";

function FullReview({ test, attempt }: { test: MockTest; attempt: MockAttempt }) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<ReviewFilter>("all");

  const rows = test.questions.map((q, i) => {
    const a = attempt.answers[q.id] || {};
    const ans = Array.isArray(q.answer) ? q.answer.join(", ") : String(q.answer);
    const stu = a.selected !== undefined
      ? (Array.isArray(a.selected) ? a.selected.join(", ") : String(a.selected))
      : a.text || "—";
    const skipped = stu === "—";
    const correct = !skipped && normalizeEq(stu, ans);
    const tone: "ok" | "err" | "muted" = skipped ? "muted" : correct ? "ok" : "err";
    return { q, i, a, ans, stu, tone, bookmarked: !!a.bookmarked };
  });

  const totals = {
    all: rows.length,
    correct: rows.filter((r) => r.tone === "ok").length,
    wrong: rows.filter((r) => r.tone === "err").length,
    skipped: rows.filter((r) => r.tone === "muted").length,
    bookmarked: rows.filter((r) => r.bookmarked).length,
  };

  const visible = rows.filter((r) => {
    if (filter === "all") return true;
    if (filter === "correct") return r.tone === "ok";
    if (filter === "wrong") return r.tone === "err";
    if (filter === "skipped") return r.tone === "muted";
    if (filter === "bookmarked") return r.bookmarked;
    return true;
  });

  const chips: { id: ReviewFilter; label: string; count: number }[] = [
    { id: "all", label: "All", count: totals.all },
    { id: "wrong", label: "Wrong", count: totals.wrong },
    { id: "skipped", label: "Skipped", count: totals.skipped },
    { id: "correct", label: "Correct", count: totals.correct },
    { id: "bookmarked", label: "Bookmarked", count: totals.bookmarked },
  ];

  return (
    <section className="rounded-3xl bg-card border border-border overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full p-5 md:p-6 flex items-center justify-between gap-3 hover:bg-muted/30 transition text-left"
        aria-expanded={open}
      >
        <div className="flex items-center gap-2 font-heading font-semibold">
          <ListChecks className="size-4 text-indigo-500" /> Full answer review
          <span className="text-xs font-normal text-muted-foreground tabular-nums">({test.questions.length})</span>
        </div>
        <ChevronRight className={`size-4 text-muted-foreground transition ${open ? "rotate-90" : ""}`} />
      </button>
      {open && (
        <div>
          <div className="sticky top-0 z-10 px-5 md:px-6 py-3 bg-card/95 supports-[backdrop-filter]:bg-card/80 backdrop-blur border-y border-border">
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide -mx-1 px-1">
              {chips.map((c) => {
                const on = filter === c.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => setFilter(c.id)}
                    className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                      on
                        ? "bg-indigo-600 text-white shadow-sm"
                        : "bg-muted text-muted-foreground hover:bg-muted/70"
                    }`}
                  >
                    {c.label}
                    <span className={`tabular-nums text-[10px] px-1.5 rounded-full ${on ? "bg-white/20" : "bg-background/60"}`}>{c.count}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="p-5 md:p-6 space-y-2">
            {visible.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">Nothing matches this filter.</p>
            ) : visible.map(({ q, i, ans, stu, tone }) => (
              <details key={q.id} className="rounded-2xl border border-border overflow-hidden bg-card">
                <summary className="cursor-pointer p-4 flex items-center justify-between gap-3 hover:bg-muted/40 transition">
                  <div className="min-w-0 flex items-start gap-3">
                    <span className={`mt-0.5 size-6 rounded-full grid place-items-center text-[10px] font-bold tabular-nums shrink-0 ${
                      tone === "ok" ? "bg-emerald-500 text-white" :
                      tone === "err" ? "bg-rose-500 text-white" :
                      "bg-muted text-muted-foreground"
                    }`}>{i + 1}</span>
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {QTYPE_META[q.type].short} · {q.difficulty} · {q.topic}
                      </div>
                      <div className="font-medium truncate">{q.prompt}</div>
                    </div>
                  </div>
                  <span className={`text-xs font-semibold px-2 py-1 rounded-full shrink-0 ${
                    tone === "muted" ? "bg-muted text-muted-foreground" :
                    tone === "ok" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" :
                    "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
                  }`}>
                    {tone === "muted" ? "Skipped" : tone === "ok" ? "Correct" : "Wrong"}
                  </span>
                </summary>
                <div className="p-4 border-t border-border bg-muted/20 space-y-2 text-sm">
                  <div><span className="text-muted-foreground">Your answer:</span> <span className="font-medium">{stu}</span></div>
                  <div><span className="text-muted-foreground">Correct answer:</span> <span className="font-medium text-emerald-700 dark:text-emerald-400">{ans}</span></div>
                  <div className="tabular-nums"><span className="text-muted-foreground">Estimated time:</span> {q.estimatedSeconds}s</div>
                  {q.explanation && (
                    <div className="text-xs text-muted-foreground italic border-l-2 border-indigo-400 pl-3 mt-2">{q.explanation}</div>
                  )}
                </div>
              </details>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}


// ============================================================================
// Premium Runner helpers — HeaderIcon, MetaChip, ToolBtn, NavBtn, IntelligencePanel, CalcOverlay
// ============================================================================

function getGridCols(focus: boolean, left: boolean, right: boolean, zen: boolean): string {
  if (focus || zen) return "minmax(0,1fr)";
  const cols: string[] = [];
  if (left) cols.push("260px");
  cols.push("minmax(0,1fr)");
  if (right) cols.push("320px");
  return cols.join(" ");
}

function HeaderIcon({
  children, label, onClick, active, className,
}: { children: React.ReactNode; label: string; onClick: () => void; active?: boolean; className?: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      onClick={onClick}
      className={[
        "p-2 rounded-xl transition",
        active
          ? "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300"
          : "text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800",
        className ?? "",
      ].join(" ")}
    >
      {children}
    </button>
  );
}

function MetaChip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 text-[11px] font-medium">
      {children}
    </span>
  );
}

function ToolBtn({
  children, label, onClick, active,
}: { children: React.ReactNode; label: string; onClick: () => void; active?: boolean }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      className={[
        "p-2 rounded-lg transition",
        active
          ? "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10"
          : "text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800",
      ].join(" ")}
    >
      {children}
    </button>
  );
}

function NavBtn({
  children, onClick, disabled, label, className,
}: { children: React.ReactNode; onClick: () => void; disabled?: boolean; label: string; className?: string }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={[
        "h-10 px-3 sm:px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900",
        "text-[13px] font-medium text-slate-700 dark:text-slate-200",
        "hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed",
        "inline-flex items-center gap-1.5 transition",
        className ?? "",
      ].join(" ")}
    >
      {children}
    </button>
  );
}

function IntelligencePanel({
  test, answers, elapsed, remaining, idx, onClose,
}: {
  test: MockTest;
  answers: Record<string, MockAnswerState>;
  elapsed: number;
  remaining: number;
  idx: number;
  onClose: () => void;
}) {
  const total = test.questions.length;
  const answered = test.questions.filter((q) => {
    const a = answers[q.id];
    return a && (a.selected != null || (a.text && a.text.trim()));
  }).length;
  const marked = test.questions.filter((q) => answers[q.id]?.marked).length;
  const confidentAnswered = test.questions.filter((q) => {
    const a = answers[q.id];
    return a?.confidence === "high" && (a.selected != null || (a.text && a.text.trim()));
  }).length;
  const avgSec = answered > 0 ? Math.round(elapsed / answered) : 0;
  const remainingQs = total - idx - 1;
  const pace = remainingQs > 0 ? Math.round(remaining / Math.max(1, remainingQs)) : 0;
  const estAccuracy = answered > 0 ? Math.round((confidentAnswered / answered) * 90 + 40) / 1 : 0;
  const predictedScore = answered > 0
    ? Math.round(
        confidentAnswered * (test.questions[0]?.marks ?? 2) * 0.85 +
        (answered - confidentAnswered) * (test.questions[0]?.marks ?? 2) * 0.45,
      )
    : 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">Intelligence</div>
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">Live performance</div>
        </div>
        <button aria-label="Hide panel" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:text-slate-100">
          <X className="size-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <IntelStat label="Answered" value={`${answered}/${total}`} tone="blue" />
        <IntelStat label="Marked" value={String(marked)} tone="amber" />
        <IntelStat label="Avg / Q" value={fmtTime(avgSec)} tone="slate" />
        <IntelStat label="Pace / left" value={fmtTime(pace)} tone={pace < avgSec && avgSec > 0 ? "rose" : "emerald"} />
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 bg-gradient-to-br from-blue-50 to-white dark:from-blue-500/5 dark:to-slate-900/40">
        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-blue-700 dark:text-blue-300">
          <Sparkles className="size-3" /> Predicted
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <div className="text-3xl font-black tabular-nums tracking-tight text-slate-900 dark:text-slate-100">{predictedScore}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400">points · rough</div>
        </div>
        <div className="mt-2.5 relative h-1.5 rounded-full bg-slate-100 dark:bg-slate-800/70 overflow-hidden">
          <div className="absolute inset-y-0 left-0 bg-blue-600 dark:bg-blue-500 rounded-full transition-all" style={{ width: `${Math.min(100, estAccuracy)}%` }} />
        </div>
        <div className="mt-1 text-[10.5px] text-slate-500 dark:text-slate-400 tabular-nums">Est. accuracy ~{Math.min(100, Math.max(0, estAccuracy))}%</div>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 bg-white dark:bg-slate-900/40">
        <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-2">Raman suggests</div>
        <ul className="space-y-1.5 text-[12px] text-slate-700 dark:text-slate-300 leading-relaxed">
          {marked > 3 && <li className="flex gap-1.5"><span className="text-amber-500">•</span> {marked} marked — revisit before submit.</li>}
          {pace > 0 && avgSec > 0 && pace < avgSec && <li className="flex gap-1.5"><span className="text-rose-500">•</span> Pace behind — speed up on unfamiliar Qs.</li>}
          {answered === 0 && <li className="flex gap-1.5"><span className="text-blue-500">•</span> Start with a Q you're confident about.</li>}
          {answered > 0 && marked === 0 && confidentAnswered === answered && <li className="flex gap-1.5"><span className="text-emerald-500">•</span> Strong run — keep momentum.</li>}
        </ul>
      </div>
    </div>
  );
}

function IntelStat({ label, value, tone }: { label: string; value: string; tone: "blue" | "amber" | "slate" | "emerald" | "rose" }) {
  const tones: Record<string, string> = {
    blue: "text-blue-700 dark:text-blue-300",
    amber: "text-amber-700 dark:text-amber-300",
    slate: "text-slate-900 dark:text-slate-100",
    emerald: "text-emerald-700 dark:text-emerald-300",
    rose: "text-rose-700 dark:text-rose-300",
  };
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 p-2.5">
      <div className="text-[9.5px] font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400">{label}</div>
      <div className={`mt-0.5 text-base font-bold tabular-nums ${tones[tone]}`}>{value}</div>
    </div>
  );
}

function CalcOverlay({ onClose }: { onClose: () => void }) {
  const [expr, setExpr] = useState("");
  const [out, setOut] = useState("");
  const evalExpr = () => {
    try {
      // eslint-disable-next-line no-new-func
      const val = Function(`"use strict"; return (${expr.replace(/[^-()\d/*+.%\s]/g, "")})`)();
      setOut(String(val));
    } catch { setOut("Error"); }
  };
  return (
    <div className="fixed bottom-20 right-4 z-40 w-64 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-3 animate-scale-in">
      <div className="flex items-center justify-between mb-2">
        <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">Calculator</div>
        <button aria-label="Close" onClick={onClose} className="p-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"><X className="size-3.5" /></button>
      </div>
      <input
        value={expr}
        onChange={(e) => setExpr(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") evalExpr(); }}
        placeholder="e.g. (240*15)/100"
        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/40"
      />
      <div className="mt-2 flex items-center justify-between gap-2">
        <div className="text-lg font-mono tabular-nums truncate text-slate-900 dark:text-slate-100">{out || "—"}</div>
        <button onClick={evalExpr} className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold">=</button>
      </div>
    </div>
  );
}
