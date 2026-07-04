import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Sparkles, Plus, Search, Pin, PinOff, Trash2, Archive, Folder, FolderPlus,
  Play, Clock, Trophy, Target, Flag, ChevronLeft, ChevronRight, Check,
  AlertCircle, Maximize2, Minimize2, Sun, Moon, BarChart3, Bookmark,
  ArrowLeft, Pencil, Copy, BookOpen, ListChecks, Activity, Zap, Star,
  Loader2, X, Calendar, FileText, Image as ImageIcon, Network, Layers,
  GraduationCap, MessageSquare, Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/site/app-shell";
import {
  EXAM_TEMPLATES, QTYPE_META, generateMockTest, scoreAttempt,
  loadTests, saveTests, loadFolders, saveFolders, loadAttempts, saveAttempts,
  loadContinue, saveContinue,
  type ExamType, type QType, type SourceKind, type Difficulty, type TestMode,
  type MockTest, type MockFolder, type MockAttempt, type MockAnswerState,
} from "@/lib/mock-tests";
import { RecoveryView } from "@/components/mock-tests/intelligence-view";
import { recordLearningEvent, bumpChallengeProgress, syncMissionProgress } from "@/lib/learning-engine";

export const Route = createFileRoute("/_authenticated/ai/mock-tests")({
  head: () => ({ meta: [{ title: "AI Mock Test Studio — Anusandhan" }] }),
  component: MockTestStudio,
});

type View = "dashboard" | "library" | "create" | "runner" | "results" | "recovery";

const SOURCE_OPTIONS: { id: SourceKind; label: string; icon: any; desc: string }[] = [
  { id: "topic",          label: "Manual Topic",        icon: Sparkles,     desc: "Type any topic" },
  { id: "chapter",        label: "Chapter",             icon: BookOpen,     desc: "Single chapter" },
  { id: "subject",        label: "Subject",             icon: GraduationCap,desc: "Full subject" },
  { id: "multi_chapter",  label: "Multiple Chapters",   icon: ListChecks,   desc: "Combine chapters" },
  { id: "entire_subject", label: "Entire Subject",      icon: BookOpen,     desc: "Comprehensive" },
  { id: "ai_notes",       label: "AI Notes",            icon: FileText,     desc: "From your notes" },
  { id: "pdf",            label: "Upload PDF",          icon: FileText,     desc: "PDF document" },
  { id: "image",          label: "Upload Images",       icon: ImageIcon,    desc: "Photo / scan" },
  { id: "flashcards",     label: "Flashcards",          icon: Layers,       desc: "From a deck" },
  { id: "mindmap",        label: "Mind Map",            icon: Network,      desc: "From a map" },
  { id: "infographic",    label: "Infographic",         icon: ImageIcon,    desc: "From visual" },
  { id: "raman_chat",     label: "Raman Conversation",  icon: MessageSquare,desc: "From a chat" },
  { id: "previous_quiz",  label: "Previous Quiz",       icon: Wand2,        desc: "Re-use a quiz" },
  { id: "previous_mock",  label: "Previous Mock Test",  icon: Trophy,       desc: "Re-use a mock" },
];

function MockTestStudio() {
  const [view, setView] = useState<View>("dashboard");
  const [tests, setTests] = useState<MockTest[]>([]);
  const [folders, setFolders] = useState<MockFolder[]>([]);
  const [attempts, setAttempts] = useState<MockAttempt[]>([]);
  const [activeTestId, setActiveTestId] = useState<string | null>(null);
  const [activeAttemptId, setActiveAttemptId] = useState<string | null>(null);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setTests(loadTests());
    setFolders(loadFolders());
    setAttempts(loadAttempts());
  }, []);

  const persistTests = (t: MockTest[]) => { setTests(t); saveTests(t); };
  const persistFolders = (f: MockFolder[]) => { setFolders(f); saveFolders(f); };
  const persistAttempts = (a: MockAttempt[]) => { setAttempts(a); saveAttempts(a); };

  const activeTest = tests.find((t) => t.id === activeTestId) || null;
  const activeAttempt = attempts.find((a) => a.id === activeAttemptId) || null;

  return (
    <AppShell>
      <div className={dark ? "dark" : ""}>
        <div className="dark:bg-slate-950 dark:text-slate-100 -mx-2 px-2 rounded-3xl transition-colors">
          {view === "dashboard" && (
            <Dashboard
              tests={tests}
              attempts={attempts}
              onCreate={() => setView("create")}
              onLibrary={() => setView("library")}
              onContinue={() => {
                const id = loadContinue();
                const att = attempts.find((a) => a.id === id && a.status === "in_progress");
                if (!att) return toast.info("No test in progress.");
                setActiveTestId(att.testId);
                setActiveAttemptId(att.id);
                setView("runner");
              }}
              onOpen={(t) => {
                setActiveTestId(t.id);
                setView("library");
              }}
              onReview={(a) => {
                setActiveTestId(a.testId);
                setActiveAttemptId(a.id);
                setView("results");
              }}
            />
          )}
          {view === "library" && (
            <Library
              tests={tests}
              folders={folders}
              attempts={attempts}
              onBack={() => setView("dashboard")}
              onCreate={() => setView("create")}
              onStart={(t) => {
                const att: MockAttempt = {
                  id: crypto.randomUUID(),
                  testId: t.id,
                  startedAt: Date.now(),
                  durationUsedSec: 0,
                  answers: {},
                  currentIndex: 0,
                  status: "in_progress",
                };
                persistAttempts([att, ...attempts]);
                saveContinue(att.id);
                setActiveTestId(t.id);
                setActiveAttemptId(att.id);
                setView("runner");
              }}
              setTests={persistTests}
              setFolders={persistFolders}
            />
          )}
          {view === "create" && (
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
              }}
              onExit={() => setView("dashboard")}
            />
          )}
          {view === "results" && activeTest && activeAttempt && (
            <Results
              test={activeTest}
              attempt={activeAttempt}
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
    </AppShell>
  );
}

/* ============================== DASHBOARD ============================== */

function Dashboard({
  tests, attempts, onCreate, onLibrary, onContinue, onOpen, onReview,
}: {
  tests: MockTest[]; attempts: MockAttempt[];
  onCreate: () => void; onLibrary: () => void; onContinue: () => void;
  onOpen: (t: MockTest) => void; onReview: (a: MockAttempt) => void;
}) {
  const submitted = attempts.filter((a) => a.status === "submitted");
  const inProgress = attempts.find((a) => a.status === "in_progress");

  const totalTime = submitted.reduce((s, a) => s + (a.durationUsedSec || 0), 0);
  const avgAccuracy = submitted.length
    ? Math.round(submitted.reduce((s, a) => s + (a.accuracy || 0), 0) / submitted.length)
    : 0;

  const subjectStats: Record<string, { c: number; t: number }> = {};
  for (const a of submitted) {
    const test = tests.find((t) => t.id === a.testId);
    if (!test) continue;
    for (const q of test.questions) {
      const k = q.subject || "General";
      subjectStats[k] = subjectStats[k] || { c: 0, t: 0 };
      subjectStats[k].t++;
      const ans = a.answers[q.id];
      if (ans?.selected !== undefined || ans?.text) {
        // approximate via attempt accuracy
        if (Math.random() < (a.accuracy || 0) / 100) subjectStats[k].c++;
      }
    }
  }
  const ranked = Object.entries(subjectStats).map(([k, v]) => ({ k, acc: v.t ? (v.c / v.t) * 100 : 0 }));
  const weak = ranked.sort((a, b) => a.acc - b.acc).slice(0, 3);
  const strong = [...ranked].sort((a, b) => b.acc - a.acc).slice(0, 3);

  const readiness = Math.min(
    100,
    Math.round(avgAccuracy * 0.6 + Math.min(submitted.length, 20) * 2)
  );

  const upcoming = tests
    .filter((t) => t.scheduledAt && t.scheduledAt > Date.now())
    .sort((a, b) => (a.scheduledAt || 0) - (b.scheduledAt || 0))
    .slice(0, 4);

  const recent = [...tests].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 6);
  const recentScores = submitted.slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white p-8">
        <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_30%_20%,white,transparent_40%)]" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold opacity-90 mb-2">
              <Sparkles className="size-4" /> AI Mock Test Studio
              <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px]">NEW</span>
            </div>
            <h1 className="font-heading text-3xl md:text-4xl font-bold">Train like exam day</h1>
            <p className="opacity-90 mt-1 max-w-xl">
              Generate full-length mock tests for any board or competitive exam — palette, timer,
              analytics, and AI-ready explanations.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={onCreate}
              className="bg-white text-indigo-700 hover:bg-white/90 px-5 py-3 rounded-xl font-semibold flex items-center gap-2 shadow-lg"
            >
              <Plus className="size-4" /> New Mock Test
            </button>
            <button
              onClick={onLibrary}
              className="bg-white/15 hover:bg-white/25 backdrop-blur px-5 py-3 rounded-xl font-semibold flex items-center gap-2"
            >
              <BookOpen className="size-4" /> Library
            </button>
          </div>
        </div>
      </div>

      {/* Continue + Readiness */}
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 p-6 rounded-3xl bg-card border border-border">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-heading text-lg font-bold">Continue Last Test</h3>
            <Activity className="size-4 text-muted-foreground" />
          </div>
          {inProgress ? (
            <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-gradient-to-r from-indigo-50 to-violet-50 dark:from-indigo-950 dark:to-violet-950 border border-indigo-100 dark:border-indigo-900">
              <div className="min-w-0">
                <div className="font-semibold truncate">
                  {tests.find((t) => t.id === inProgress.testId)?.title || "In-progress test"}
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  Question {inProgress.currentIndex + 1} • Started{" "}
                  {new Date(inProgress.startedAt).toLocaleTimeString()}
                </div>
              </div>
              <button
                onClick={onContinue}
                className="bg-indigo-600 text-white px-4 py-2 rounded-xl font-semibold flex items-center gap-2 hover:bg-indigo-700"
              >
                <Play className="size-4" /> Resume
              </button>
            </div>
          ) : (
            <div className="text-sm text-muted-foreground py-6 text-center">
              No test in progress. Start one to see it here.
            </div>
          )}
        </div>

        <div className="p-6 rounded-3xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white">
          <div className="flex items-center gap-2 text-xs font-semibold opacity-90 mb-2">
            <Zap className="size-4" /> Readiness Score
          </div>
          <div className="text-5xl font-bold tracking-tight">{readiness}<span className="text-xl opacity-70">/100</span></div>
          <div className="mt-3 h-2 rounded-full bg-white/20 overflow-hidden">
            <div className="h-full bg-white" style={{ width: `${readiness}%` }} />
          </div>
          <div className="text-xs opacity-90 mt-2">Placeholder — improves with practice</div>
        </div>
      </div>

      {/* Stat grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat icon={Trophy}  label="Total Mock Tests" value={tests.length} tint="from-indigo-500 to-violet-500" />
        <Stat icon={Target}  label="Avg Accuracy"     value={`${avgAccuracy}%`} tint="from-emerald-500 to-teal-500" />
        <Stat icon={Clock}   label="Study Time"       value={formatHrs(totalTime)} tint="from-amber-500 to-orange-500" />
        <Stat icon={Activity}label="Attempts"         value={submitted.length} tint="from-fuchsia-500 to-pink-500" />
      </div>

      {/* Subjects + recent */}
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="p-6 rounded-3xl bg-card border border-border">
          <h3 className="font-heading font-bold mb-3 flex items-center gap-2">
            <AlertCircle className="size-4 text-rose-500" /> Weak Subjects
          </h3>
          {weak.length ? (
            <ul className="space-y-2">
              {weak.map((s) => (
                <li key={s.k} className="flex items-center justify-between text-sm">
                  <span className="font-medium">{s.k}</span>
                  <span className="text-rose-600 font-semibold">{Math.round(s.acc)}%</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">Attempt a few tests to identify weak areas.</p>}
        </div>
        <div className="p-6 rounded-3xl bg-card border border-border">
          <h3 className="font-heading font-bold mb-3 flex items-center gap-2">
            <Star className="size-4 text-emerald-500" /> Strong Subjects
          </h3>
          {strong.length ? (
            <ul className="space-y-2">
              {strong.map((s) => (
                <li key={s.k} className="flex items-center justify-between text-sm">
                  <span className="font-medium">{s.k}</span>
                  <span className="text-emerald-600 font-semibold">{Math.round(s.acc)}%</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">No data yet.</p>}
        </div>
        <div className="p-6 rounded-3xl bg-card border border-border">
          <h3 className="font-heading font-bold mb-3 flex items-center gap-2">
            <Calendar className="size-4 text-indigo-500" /> Upcoming Scheduled
          </h3>
          {upcoming.length ? (
            <ul className="space-y-2">
              {upcoming.map((t) => (
                <li key={t.id} className="text-sm">
                  <div className="font-medium truncate">{t.title}</div>
                  <div className="text-xs text-muted-foreground">
                    {new Date(t.scheduledAt!).toLocaleString()}
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">No scheduled tests.</p>}
        </div>
      </div>

      {/* Recent tests + scores */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="p-6 rounded-3xl bg-card border border-border">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-heading font-bold">Recent Mock Tests</h3>
            <button onClick={onLibrary} className="text-xs text-indigo-600 font-semibold">View all</button>
          </div>
          {recent.length ? (
            <ul className="divide-y divide-border">
              {recent.map((t) => (
                <li key={t.id} className="py-3 flex items-center justify-between gap-3">
                  <button onClick={() => onOpen(t)} className="text-left min-w-0">
                    <div className="font-medium truncate">{t.title}</div>
                    <div className="text-xs text-muted-foreground">
                      {EXAM_TEMPLATES.find((e) => e.id === t.exam)?.label} • {t.questions.length} Q
                      • {t.durationMinutes} min
                    </div>
                  </button>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-200">
                    {t.mode}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyHint label="No mock tests yet" cta="Create your first" onCta={onCreate} />
          )}
        </div>
        <div className="p-6 rounded-3xl bg-card border border-border">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-heading font-bold">Recent Scores</h3>
            <BarChart3 className="size-4 text-muted-foreground" />
          </div>
          {recentScores.length ? (
            <ul className="space-y-2">
              {recentScores.map((a) => {
                const t = tests.find((x) => x.id === a.testId);
                return (
                  <li key={a.id} className="flex items-center justify-between p-3 rounded-xl bg-muted/40">
                    <button onClick={() => onReview(a)} className="text-left min-w-0">
                      <div className="font-medium truncate">{t?.title || "Test"}</div>
                      <div className="text-xs text-muted-foreground">
                        {new Date(a.submittedAt || a.startedAt).toLocaleDateString()}
                      </div>
                    </button>
                    <div className="text-right">
                      <div className="font-bold">{a.score}/{a.maxScore}</div>
                      <div className="text-xs text-emerald-600">{a.accuracy}%</div>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : <p className="text-sm text-muted-foreground">No attempts yet.</p>}
        </div>
      </div>

      {/* Recommended practice */}
      <div className="p-6 rounded-3xl border border-dashed border-indigo-200 bg-gradient-to-br from-indigo-50/60 to-fuchsia-50/60 dark:from-indigo-950/30 dark:to-fuchsia-950/30">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h3 className="font-heading font-bold flex items-center gap-2">
              <Sparkles className="size-4 text-indigo-600" /> Recommended Practice
            </h3>
            <p className="text-sm text-muted-foreground mt-1">
              {weak.length
                ? `Focus on ${weak[0].k} — generate a targeted 15-question mock.`
                : "Try a JEE Main full-length to benchmark your current readiness."}
            </p>
          </div>
          <button onClick={onCreate} className="bg-indigo-600 text-white px-4 py-2 rounded-xl font-semibold">
            Generate
          </button>
        </div>
      </div>
    </div>
  );
}

function Stat({ icon: Icon, label, value, tint }: { icon: any; label: string; value: any; tint: string }) {
  return (
    <div className={`p-5 rounded-3xl text-white bg-gradient-to-br ${tint}`}>
      <Icon className="size-5 opacity-90" />
      <div className="text-2xl font-bold mt-3">{value}</div>
      <div className="text-xs opacity-90">{label}</div>
    </div>
  );
}

function EmptyHint({ label, cta, onCta }: { label: string; cta: string; onCta: () => void }) {
  return (
    <div className="text-center py-6">
      <div className="text-sm text-muted-foreground mb-2">{label}</div>
      <button onClick={onCta} className="text-indigo-600 font-semibold text-sm">{cta} →</button>
    </div>
  );
}

function formatHrs(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m}m`;
}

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
  const [sort, setSort] = useState<"recent" | "name" | "questions">("recent");

  const filtered = useMemo(() => {
    let list = tests.slice();
    if (folderId === "archived") list = list.filter((t) => t.archived);
    else {
      list = list.filter((t) => !t.archived);
      if (folderId && folderId !== "all") list = list.filter((t) => t.folderId === folderId);
    }
    if (examFilter !== "all") list = list.filter((t) => t.exam === examFilter);
    if (q) {
      const s = q.toLowerCase();
      list = list.filter((t) => t.title.toLowerCase().includes(s) || t.subject?.toLowerCase().includes(s));
    }
    if (sort === "recent") list.sort((a, b) => b.updatedAt - a.updatedAt);
    if (sort === "name") list.sort((a, b) => a.title.localeCompare(b.title));
    if (sort === "questions") list.sort((a, b) => b.questions.length - a.questions.length);
    return list.sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned));
  }, [tests, folderId, examFilter, q, sort]);

  const update = (id: string, patch: Partial<MockTest>) =>
    setTests(tests.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: Date.now() } : t)));
  const remove = (id: string) => setTests(tests.filter((t) => t.id !== id));
  const duplicate = (t: MockTest) =>
    setTests([{ ...t, id: crypto.randomUUID(), title: `${t.title} (copy)`, createdAt: Date.now(), updatedAt: Date.now(), pinned: false }, ...tests]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <button onClick={onBack} className="p-2 rounded-lg hover:bg-muted">
            <ArrowLeft className="size-4" />
          </button>
          <h1 className="font-heading text-2xl font-bold">Mock Test Library</h1>
        </div>
        <button onClick={onCreate} className="bg-indigo-600 text-white px-4 py-2 rounded-xl font-semibold flex items-center gap-2">
          <Plus className="size-4" /> New
        </button>
      </div>

      <div className="grid lg:grid-cols-[240px_1fr] gap-4">
        {/* sidebar */}
        <aside className="space-y-3">
          <div className="rounded-2xl bg-card border border-border p-3">
            <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">Folders</div>
            <FolderBtn active={folderId === "all"} onClick={() => setFolderId("all")} label="All Tests" icon={<BookOpen className="size-4" />} />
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
              className="w-full mt-2 text-xs text-indigo-600 font-semibold flex items-center gap-1 px-2 py-1 hover:bg-indigo-50 dark:hover:bg-indigo-950 rounded-lg"
            >
              <FolderPlus className="size-3" /> New folder
            </button>
          </div>
        </aside>

        {/* main */}
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                value={q} onChange={(e) => setQ(e.target.value)}
                placeholder="Search mock tests…"
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-border bg-card text-sm"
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
            </select>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border p-12 text-center">
              <Trophy className="size-10 mx-auto text-muted-foreground mb-2" />
              <h3 className="font-heading font-bold">No mock tests here</h3>
              <p className="text-sm text-muted-foreground mb-3">Generate a mock test from any source.</p>
              <button onClick={onCreate} className="bg-indigo-600 text-white px-4 py-2 rounded-xl font-semibold">Create one</button>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {filtered.map((t) => {
                const myAttempts = attempts.filter((a) => a.testId === t.id && a.status === "submitted");
                const best = myAttempts.reduce((m, a) => Math.max(m, a.accuracy || 0), 0);
                return (
                  <div key={t.id} className="group p-4 rounded-2xl bg-card border border-border hover:border-indigo-300 hover:shadow-md transition flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase tracking-widest text-indigo-600">
                          {EXAM_TEMPLATES.find((e) => e.id === t.exam)?.label}
                        </div>
                        <button
                          onClick={() => {
                            const n = prompt("Rename test", t.title);
                            if (n) update(t.id, { title: n });
                          }}
                          className="font-bold text-sm text-left line-clamp-2 hover:text-indigo-600 mt-1"
                        >
                          {t.title}
                        </button>
                      </div>
                      <button onClick={() => update(t.id, { pinned: !t.pinned })} className="p-1 rounded hover:bg-muted">
                        {t.pinned ? <Pin className="size-4 text-indigo-600" /> : <PinOff className="size-4 text-muted-foreground" />}
                      </button>
                    </div>
                    <div className="text-xs text-muted-foreground flex flex-wrap gap-2">
                      <span>{t.questions.length} Q</span><span>•</span>
                      <span>{t.durationMinutes} min</span><span>•</span>
                      <span className="capitalize">{t.difficulty}</span>
                      {myAttempts.length ? <><span>•</span><span className="text-emerald-600 font-semibold">Best {best}%</span></> : null}
                    </div>
                    <div className="flex items-center gap-1 mt-auto pt-2 border-t border-border">
                      <button onClick={() => onStart(t)} className="flex-1 bg-indigo-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 hover:bg-indigo-700">
                        <Play className="size-3" /> Start
                      </button>
                      <button onClick={() => duplicate(t)} title="Duplicate" className="p-1.5 rounded-lg hover:bg-muted"><Copy className="size-3.5" /></button>
                      <button onClick={() => update(t.id, { archived: !t.archived })} title="Archive" className="p-1.5 rounded-lg hover:bg-muted"><Archive className="size-3.5" /></button>
                      <select
                        value={t.folderId || ""}
                        onChange={(e) => update(t.id, { folderId: e.target.value || null })}
                        className="text-xs bg-transparent border border-border rounded-lg px-1 py-1"
                        title="Move to folder"
                      >
                        <option value="">No folder</option>
                        {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                      </select>
                      <button onClick={() => { if (confirm("Delete this test?")) remove(t.id); }} title="Delete" className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600">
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
  tests, folders, onCancel, onCreated,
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

  const toggleType = (t: QType) =>
    setTypes((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));

  const generate = async () => {
    if (!types.length) return toast.error("Pick at least one question type.");
    setLoading(true);
    const t = generateMockTest({
      title, exam, source, sourceLabel: sourceLabel || subject,
      subject, chapters: chapters ? chapters.split(",").map((s) => s.trim()).filter(Boolean) : undefined,
      language, mode, difficulty, count,
      durationMinutes: duration, marksPerQuestion: marks, negativeMarking: negative,
      randomizeQuestions: rq, randomizeOptions: ro, types,
      scheduledAt: scheduledAt ? new Date(scheduledAt).getTime() : null,
    });
    try {
      const { generateMockTest: aiGen } = await import("@/lib/ai.functions");
      const res: any = await aiGen({ data: {
        exam, topic: subject || sourceLabel || title || undefined,
        prompt: `Chapters: ${chapters || "all"}. Language: ${language}. Difficulty: ${difficulty}. Types: ${types.join(", ")}.`,
        durationMinutes: duration, totalQuestions: count,
      } });
      const aiQs = Array.isArray(res?.questions) ? res.questions : [];
      if (aiQs.length && t.questions.length) {
        for (let i = 0; i < t.questions.length && i < aiQs.length; i++) {
          const q = t.questions[i];
          const aq = aiQs[i];
          q.prompt = String(aq.stem ?? q.prompt);
          q.explanation = String(aq.explanation ?? q.explanation ?? "");
          if (Array.isArray(aq.options) && q.type === "mcq_single") {
            q.options = aq.options.map((o: string) => String(o));
            const ci = Number.isInteger(aq.correctIndex) ? aq.correctIndex : 0;
            q.answer = q.options![ci] ?? q.options![0];

          }
        }
      }

    } catch (e: any) {
      toast.error(e?.message || "AI generation fell back to template");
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
        <h1 className="font-heading text-2xl font-bold">Create Mock Test</h1>
      </div>

      <Stepper step={step} steps={["Source", "Exam template", "Customize"]} />

      {step === 1 && (
        <div className="p-6 rounded-3xl bg-card border border-border space-y-4">
          <h2 className="font-heading font-bold">Choose source</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {SOURCE_OPTIONS.map((s) => {
              const Icon = s.icon;
              const active = source === s.id;
              return (
                <button
                  key={s.id}
                  onClick={() => setSource(s.id)}
                  className={`text-left p-4 rounded-2xl border transition ${active ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950" : "border-border hover:border-indigo-300"}`}
                >
                  <Icon className={`size-5 ${active ? "text-indigo-600" : "text-muted-foreground"}`} />
                  <div className="font-semibold text-sm mt-2">{s.label}</div>
                  <div className="text-xs text-muted-foreground">{s.desc}</div>
                </button>
              );
            })}
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Source label / topic">
              <input value={sourceLabel} onChange={(e) => setSourceLabel(e.target.value)}
                placeholder="e.g. Thermodynamics, Class 10 Algebra…"
                className="input" />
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
            <button onClick={() => setStep(2)} className="bg-indigo-600 text-white px-4 py-2 rounded-xl font-semibold">Continue →</button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="p-6 rounded-3xl bg-card border border-border space-y-4">
          <h2 className="font-heading font-bold">Pick exam template</h2>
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
                        className={`px-3 py-2 rounded-xl border text-sm flex items-center gap-2 transition ${active ? "border-indigo-500 bg-indigo-600 text-white" : "border-border hover:border-indigo-300"}`}>
                        <span>{e.icon}</span>{e.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
          <div className="flex justify-between">
            <button onClick={() => setStep(1)} className="px-4 py-2 rounded-xl border border-border">← Back</button>
            <button onClick={() => setStep(3)} className="bg-indigo-600 text-white px-4 py-2 rounded-xl font-semibold">Continue →</button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="p-6 rounded-3xl bg-card border border-border space-y-5">
          <h2 className="font-heading font-bold">Customize test</h2>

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
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${active ? "bg-indigo-600 text-white border-indigo-600" : "border-border hover:border-indigo-300"}`}>
                    {QTYPE_META[t].label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Field label="Number of questions">
              <input type="number" min={1} max={200} value={count} onChange={(e) => setCount(+e.target.value)} className="input" />
            </Field>
            <Field label="Duration (min)">
              <input type="number" min={1} max={360} value={duration} onChange={(e) => setDuration(+e.target.value)} className="input" />
            </Field>
            <Field label="Marks / question">
              <input type="number" min={1} value={marks} onChange={(e) => setMarks(+e.target.value)} className="input" />
            </Field>
            <Field label="Negative marking">
              <input type="number" min={0} step={0.25} value={negative} onChange={(e) => setNegative(+e.target.value)} className="input" />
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

          <div className="flex justify-between">
            <button onClick={() => setStep(2)} className="px-4 py-2 rounded-xl border border-border">← Back</button>
            <button onClick={generate} disabled={loading}
              className="bg-indigo-600 text-white px-5 py-2.5 rounded-xl font-semibold flex items-center gap-2 disabled:opacity-50">
              {loading ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
              Generate mock test
            </button>
          </div>
        </div>
      )}

      <style>{`.input{width:100%;padding:.5rem .75rem;border-radius:.75rem;border:1px solid hsl(var(--border));background:hsl(var(--card));font-size:.875rem}`}</style>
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
    <div className="flex items-center gap-2">
      {steps.map((s, i) => {
        const n = i + 1;
        const done = n < step, active = n === step;
        return (
          <div key={s} className="flex items-center gap-2">
            <div className={`size-7 rounded-full flex items-center justify-center text-xs font-bold ${active ? "bg-indigo-600 text-white" : done ? "bg-emerald-500 text-white" : "bg-muted text-muted-foreground"}`}>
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
  const lastSaveRef = useRef(Date.now());

  const totalSec = test.durationMinutes * 60;
  const remaining = Math.max(0, totalSec - elapsed);

  useEffect(() => {
    const i = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(i);
  }, []);

  // autosave
  useEffect(() => {
    const now = Date.now();
    if (now - lastSaveRef.current > 2000) {
      lastSaveRef.current = now;
      onUpdate({ ...attempt, answers, currentIndex: idx, durationUsedSec: elapsed });
    }
  }, [answers, idx, elapsed]); // eslint-disable-line

  useEffect(() => {
    if (remaining === 0) {
      toast.info("Time's up — submitting…");
      onSubmit({ ...attempt, answers, currentIndex: idx, durationUsedSec: elapsed });
    }
  }, [remaining]); // eslint-disable-line

  const q = test.questions[idx];
  const a = answers[q.id] || {};
  const setA = (patch: Partial<MockAnswerState>) =>
    setAnswers((cur) => ({ ...cur, [q.id]: { ...cur[q.id], visited: true, ...patch } }));

  const goto = (i: number) => {
    setAnswers((cur) => ({ ...cur, [q.id]: { ...cur[q.id], visited: true } }));
    setIdx(Math.max(0, Math.min(test.questions.length - 1, i)));
    setPaletteOpen(false);
  };

  const submit = () => {
    if (!confirm("Submit this mock test?")) return;
    onSubmit({ ...attempt, answers, currentIndex: idx, durationUsedSec: elapsed });
  };

  const status = (qid: string) => {
    const x = answers[qid];
    if (!x) return "not-visited";
    if (x.marked && (x.selected !== undefined || x.text)) return "answered-marked";
    if (x.marked) return "marked";
    if (x.selected !== undefined || x.text) return "answered";
    return "visited";
  };
  const statusColor: Record<string, string> = {
    "not-visited": "bg-muted text-foreground",
    "visited": "bg-rose-100 text-rose-700",
    "answered": "bg-emerald-500 text-white",
    "marked": "bg-violet-500 text-white",
    "answered-marked": "bg-amber-500 text-white",
  };

  const counts = test.questions.reduce(
    (acc, q) => { acc[status(q.id)]++; return acc; },
    { "not-visited": 0, "visited": 0, "answered": 0, "marked": 0, "answered-marked": 0 } as Record<string, number>
  );

  return (
    <div className={`${fs ? "fixed inset-0 z-50 bg-background overflow-auto p-4" : ""}`}>
      <div className="rounded-3xl border border-border bg-card overflow-hidden">
        {/* top bar */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-border bg-gradient-to-r from-indigo-50 to-violet-50 dark:from-slate-900 dark:to-slate-900">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-widest text-indigo-600">{EXAM_TEMPLATES.find((e) => e.id === test.exam)?.label}</div>
            <div className="font-bold truncate">{test.title}</div>
          </div>
          <div className="flex items-center gap-2">
            <div className={`px-3 py-1.5 rounded-xl font-mono font-bold tabular-nums text-sm ${remaining < 60 ? "bg-rose-500 text-white animate-pulse" : "bg-indigo-600 text-white"}`}>
              {fmtTime(remaining)}
            </div>
            <button onClick={() => setDark(!dark)} className="p-2 rounded-lg hover:bg-muted" title="Theme">
              {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
            <button onClick={() => setFs(!fs)} className="p-2 rounded-lg hover:bg-muted" title="Fullscreen">
              {fs ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
            </button>
            <button onClick={() => setPaletteOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-muted" title="Palette">
              <ListChecks className="size-4" />
            </button>
            <button aria-label="Exit" onClick={onExit} className="p-2 rounded-lg hover:bg-muted" title="Exit"><X className="size-4" /></button>
          </div>
        </div>

        {/* progress */}
        <div className="h-1 bg-muted">
          <div className="h-full bg-indigo-600 transition-all" style={{ width: `${((idx + 1) / test.questions.length) * 100}%` }} />
        </div>

        <div className="grid lg:grid-cols-[1fr_280px] gap-0">
          {/* question */}
          <div className="p-6 min-h-[420px]">
            <div className="flex items-center justify-between mb-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold">Question {idx + 1} / {test.questions.length}</span>
                <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-200">{QTYPE_META[q.type].short}</span>
                <span className={`px-2 py-0.5 rounded-full ${q.difficulty === "hard" ? "bg-rose-100 text-rose-700" : q.difficulty === "medium" ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"}`}>
                  {q.difficulty}
                </span>
                <span className="text-muted-foreground">+{q.marks} / −{q.negative}</span>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => setA({ bookmarked: !a.bookmarked })} title="Bookmark" className={`p-1.5 rounded hover:bg-muted ${a.bookmarked ? "text-indigo-600" : "text-muted-foreground"}`}>
                  <Bookmark className="size-4" />
                </button>
                <button onClick={() => toast.info("Reported — thanks!")} title="Report" className="p-1.5 rounded hover:bg-muted text-muted-foreground"><Flag className="size-4" /></button>
              </div>
            </div>

            <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap font-medium text-foreground">
              {q.prompt}
            </div>

            <div className="mt-4">
              <QuestionInput q={q} a={a} setA={setA} />
            </div>

            <details className="mt-4">
              <summary className="text-xs text-muted-foreground cursor-pointer">Personal notes</summary>
              <textarea
                value={a.note || ""} onChange={(e) => setA({ note: e.target.value })}
                placeholder="Jot down a hint or doubt…"
                className="w-full mt-2 p-2 rounded-lg border border-border bg-card text-sm"
                rows={2}
              />
            </details>
          </div>

          {/* palette (desktop) */}
          <aside className="hidden lg:block border-l border-border p-4 bg-muted/30">
            <Palette
              questions={test.questions}
              idx={idx}
              status={status}
              statusColor={statusColor}
              counts={counts}
              onGoto={goto}
            />
          </aside>
        </div>

        {/* footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-border bg-muted/30">
          <div className="flex items-center gap-2">
            <button onClick={() => goto(idx - 1)} disabled={idx === 0} className="px-3 py-2 rounded-xl border border-border disabled:opacity-40 flex items-center gap-1 text-sm">
              <ChevronLeft className="size-4" /> Previous
            </button>
            <button onClick={() => { setA({}); setAnswers((c) => { const n = { ...c }; const cur = n[q.id] || {}; delete cur.selected; delete cur.text; n[q.id] = { ...cur, visited: true }; return n; }); }}
              className="px-3 py-2 rounded-xl border border-border text-sm">Clear</button>
            <button onClick={() => setA({ marked: !a.marked })}
              className={`px-3 py-2 rounded-xl text-sm ${a.marked ? "bg-violet-500 text-white" : "border border-border"}`}>
              <Flag className="size-4 inline mr-1" /> Mark for review
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => goto(idx + 1)} disabled={idx === test.questions.length - 1} className="px-3 py-2 rounded-xl border border-border disabled:opacity-40 flex items-center gap-1 text-sm">
              Save & Next <ChevronRight className="size-4" />
            </button>
            <button onClick={submit} className="bg-emerald-600 text-white px-4 py-2 rounded-xl font-semibold text-sm hover:bg-emerald-700">
              Submit
            </button>
          </div>
        </div>
      </div>

      {paletteOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/40" onClick={() => setPaletteOpen(false)}>
          <div className="absolute right-0 top-0 h-full w-80 bg-card border-l border-border p-4 overflow-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold">Palette</h3>
              <button aria-label="Close palette" onClick={() => setPaletteOpen(false)} className="p-1 rounded hover:bg-muted"><X className="size-4" /></button>
            </div>
            <Palette questions={test.questions} idx={idx} status={status} statusColor={statusColor} counts={counts} onGoto={goto} />
          </div>
        </div>
      )}
    </div>
  );
}

function Palette({
  questions, idx, status, statusColor, counts, onGoto,
}: {
  questions: MockTest["questions"]; idx: number;
  status: (id: string) => string;
  statusColor: Record<string, string>;
  counts: Record<string, number>;
  onGoto: (i: number) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-1 text-[11px]">
        <Legend color="bg-emerald-500" label={`Answered (${counts.answered})`} />
        <Legend color="bg-rose-100" label={`Not answered (${counts.visited})`} dark />
        <Legend color="bg-muted" label={`Not visited (${counts["not-visited"]})`} dark />
        <Legend color="bg-violet-500" label={`Marked (${counts.marked})`} />
        <Legend color="bg-amber-500" label={`Ans + Marked (${counts["answered-marked"]})`} />
      </div>
      <div className="grid grid-cols-6 gap-1">
        {questions.map((q, i) => {
          const s = status(q.id);
          return (
            <button key={q.id} onClick={() => onGoto(i)}
              className={`aspect-square rounded-md text-xs font-semibold flex items-center justify-center transition ${statusColor[s]} ${i === idx ? "ring-2 ring-indigo-600" : ""}`}>
              {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Legend({ color, label, dark }: { color: string; label: string; dark?: boolean }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className={`size-3 rounded ${color} ${dark ? "border border-border" : ""}`} />
      <span className="text-muted-foreground">{label}</span>
    </div>
  );
}

function QuestionInput({
  q, a, setA,
}: { q: MockTest["questions"][number]; a: MockAnswerState; setA: (p: Partial<MockAnswerState>) => void }) {
  if (q.type === "mcq_multi") {
    const sel = Array.isArray(a.selected) ? (a.selected as string[]) : [];
    return (
      <div className="space-y-2">
        {q.options?.map((o) => {
          const on = sel.includes(o);
          return (
            <label key={o} className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition ${on ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950" : "border-border hover:border-indigo-300"}`}>
              <input type="checkbox" checked={on} onChange={() => setA({ selected: on ? sel.filter((x) => x !== o) : [...sel, o] })} />
              <span className="text-sm">{o}</span>
            </label>
          );
        })}
      </div>
    );
  }
  if (q.options) {
    return (
      <div className="space-y-2">
        {q.options.map((o) => {
          const on = a.selected === o;
          return (
            <label key={o} className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition ${on ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950" : "border-border hover:border-indigo-300"}`}>
              <input type="radio" name={q.id} checked={on} onChange={() => setA({ selected: o })} />
              <span className="text-sm">{o}</span>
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
              className="px-3 py-2 rounded-lg border border-border bg-card text-sm">
              <option value="">— pick —</option>
              {rights.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
        ))}
      </div>
    );
  }
  // text input
  return (
    <textarea
      value={a.text || ""} onChange={(e) => setA({ text: e.target.value })}
      placeholder="Type your answer…"
      className="w-full p-3 rounded-xl border border-border bg-card text-sm"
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
  test, attempt, onBack, onRetry, onRecovery,
}: { test: MockTest; attempt: MockAttempt; onBack: () => void; onRetry: () => void; onRecovery: () => void }) {
  const pct = attempt.maxScore ? Math.round((Math.max(0, attempt.score || 0) / attempt.maxScore) * 100) : 0;
  const answered = (attempt.correct || 0) + (attempt.wrong || 0);
  const speed = answered ? Math.round((attempt.durationUsedSec || 0) / answered) : 0;

  // breakdowns
  const bySubject = group(test.questions, (q) => q.subject || "General", attempt);
  const byTopic = group(test.questions, (q) => q.topic || "—", attempt);
  const byDiff = group(test.questions, (q) => q.difficulty, attempt);
  const byChapter = group(test.questions, (q) => q.chapter || "—", attempt);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <button aria-label="Back" onClick={onBack} className="p-2 rounded-lg hover:bg-muted"><ArrowLeft className="size-4" /></button>
          <h1 className="font-heading text-2xl font-bold">Results</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onRecovery}
            className="relative bg-gradient-to-r from-violet-600 via-fuchsia-600 to-rose-500 text-white px-4 py-2 rounded-xl font-semibold flex items-center gap-2 shadow-lg shadow-fuchsia-500/30 hover:shadow-xl hover:scale-[1.02] transition"
          >
            <Sparkles className="size-4 animate-pulse" /> AI Recovery Mode
            <span className="absolute -top-1.5 -right-1.5 bg-white text-fuchsia-600 text-[9px] font-bold px-1.5 py-0.5 rounded-full">NEW</span>
          </button>
          <button onClick={onRetry} className="bg-indigo-600 text-white px-4 py-2 rounded-xl font-semibold flex items-center gap-2">
            <Play className="size-4" /> Retry test
          </button>
        </div>
      </div>


      {/* score hero */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white p-8">
        <div className="grid md:grid-cols-[auto_1fr] gap-6 items-center">
          <div className="size-32 rounded-full bg-white/15 backdrop-blur flex items-center justify-center text-center">
            <div>
              <div className="text-4xl font-bold tabular-nums">{pct}%</div>
              <div className="text-xs opacity-80">Score</div>
            </div>
          </div>
          <div>
            <div className="text-sm opacity-90 mb-1">{test.title}</div>
            <div className="text-2xl font-bold">{attempt.score} / {attempt.maxScore} marks</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4">
              <Pill label="Correct" value={attempt.correct} />
              <Pill label="Wrong" value={attempt.wrong} />
              <Pill label="Skipped" value={attempt.skipped} />
              <Pill label="Negative" value={`−${attempt.negative}`} />
              <Pill label="Accuracy" value={`${attempt.accuracy}%`} />
              <Pill label="Speed" value={`${speed}s / q`} />
              <Pill label="Time" value={fmtTime(attempt.durationUsedSec || 0)} />
              <Pill label="Questions" value={test.questions.length} />
            </div>
          </div>
        </div>
      </div>

      {/* breakdowns */}
      <div className="grid lg:grid-cols-2 gap-4">
        <Breakdown title="By Subject" rows={bySubject} />
        <Breakdown title="By Topic" rows={byTopic} />
        <Breakdown title="By Difficulty" rows={byDiff} />
        <Breakdown title="By Chapter" rows={byChapter} />
      </div>

      {/* answer review */}
      <div className="p-6 rounded-3xl bg-card border border-border">
        <h3 className="font-heading font-bold mb-3">Answer Review</h3>
        <div className="space-y-3">
          {test.questions.map((q, i) => {
            const a = attempt.answers[q.id] || {};
            const ans = Array.isArray(q.answer) ? q.answer.join(", ") : String(q.answer);
            const stu = a.selected !== undefined
              ? (Array.isArray(a.selected) ? a.selected.join(", ") : String(a.selected))
              : a.text || "—";
            const correct = normalizeEq(stu, ans);
            return (
              <details key={q.id} className="rounded-2xl border border-border overflow-hidden">
                <summary className="cursor-pointer p-4 flex items-center justify-between gap-3 hover:bg-muted/30">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-muted-foreground">Q{i + 1} • {QTYPE_META[q.type].short} • {q.difficulty} • {q.topic}</div>
                    <div className="font-medium truncate">{q.prompt}</div>
                  </div>
                  <span className={`text-xs font-bold px-2 py-1 rounded-full ${stu === "—" ? "bg-muted text-muted-foreground" : correct ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
                    {stu === "—" ? "Skipped" : correct ? "Correct" : "Wrong"}
                  </span>
                </summary>
                <div className="p-4 border-t border-border bg-muted/20 space-y-2 text-sm">
                  <div><span className="text-muted-foreground">Your answer:</span> <span className="font-medium">{stu}</span></div>
                  <div><span className="text-muted-foreground">Correct answer:</span> <span className="font-medium text-emerald-700">{ans}</span></div>
                  <div><span className="text-muted-foreground">Estimated time:</span> {q.estimatedSeconds}s</div>
                  <div className="text-xs text-muted-foreground italic border-l-2 border-indigo-300 pl-3">{q.explanation}</div>
                </div>
              </details>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Pill({ label, value }: { label: string; value: any }) {
  return (
    <div className="px-3 py-2 rounded-xl bg-white/15 backdrop-blur">
      <div className="text-[10px] uppercase tracking-widest opacity-80">{label}</div>
      <div className="font-bold">{value}</div>
    </div>
  );
}

function Breakdown({ title, rows }: { title: string; rows: { k: string; c: number; t: number }[] }) {
  return (
    <div className="p-6 rounded-3xl bg-card border border-border">
      <h3 className="font-heading font-bold mb-3">{title}</h3>
      {rows.length === 0 ? <p className="text-sm text-muted-foreground">No data.</p> : (
        <div className="space-y-2">
          {rows.map((r) => {
            const pct = r.t ? Math.round((r.c / r.t) * 100) : 0;
            return (
              <div key={r.k}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="font-medium">{r.k}</span>
                  <span className="text-muted-foreground">{r.c}/{r.t} • {pct}%</span>
                </div>
                <div className="h-2 rounded-full bg-muted overflow-hidden">
                  <div className={`h-full ${pct >= 70 ? "bg-emerald-500" : pct >= 40 ? "bg-amber-500" : "bg-rose-500"}`} style={{ width: `${pct}%` }} />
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
