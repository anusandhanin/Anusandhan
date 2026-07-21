import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, useEffect } from "react";
import {
  Trophy, Flame, Award, Sparkles, Target, BookOpenCheck, Clock, Filter,
  Search, Pin, Star, Archive, Trash2, Copy, Pencil, RefreshCw, CheckCircle2,
  SkipForward, CalendarDays, Crown, Medal, Coins, ChevronRight, Download,
  AlertCircle, Bookmark, NotebookPen, Wand2, Layers, FileText, Network,
  Image as ImageIcon, GraduationCap, BarChart3, X, ChevronDown, Zap,
  Share2, Plus, ArrowUp, ArrowDown,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import { useAuth } from "@/lib/auth";
import {
  collectWrongQuestions, loadWrongOverlay, saveWrongOverlay,
  loadRevisionQueue, saveRevisionQueue, autoSyncRevisionQueue,
  loadRewards, grantReward, deriveProgress,
  COMPETE_ACHIEVEMENTS, deriveAchievementProgress,
  loadHistoryOverlay, saveHistoryOverlay,
  renameTest, duplicateTest, archiveTest, deleteTest, pinTest,
  fakeLeaderboard,
  type Priority, type RevisionItem, type WrongRow,
} from "@/lib/competitive";
import { loadTests, loadAttempts, type MockTest } from "@/lib/mock-tests";
import { loadGame, levelForXp, xpForLevel, DAILY_CHALLENGES, WEEKLY_CHALLENGES } from "@/lib/gamification";

export const Route = createFileRoute("/_authenticated/compete")({
  head: () => ({
    meta: [
      { title: "Competitive Hub — Anusandhan" },
      { name: "description", content: "Wrong-question bank, revision queue, leaderboards, challenges, rewards, and mock test history." },
    ],
  }),
  component: CompetePage,
});

type Tab = "overview" | "wrong" | "revision" | "leaderboards" | "challenges" | "achievements" | "rewards" | "history";

function CompetePage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>("overview");
  const [tick, setTick] = useState(0);
  const refresh = () => setTick((t) => t + 1);

  useEffect(() => { autoSyncRevisionQueue(); }, [tick]);

  const game = useMemo(() => loadGame(), [tick]);
  const tests = useMemo(() => loadTests(), [tick]);
  const attempts = useMemo(() => loadAttempts(), [tick]);
  const submitted = attempts.filter((a) => a.status === "submitted");
  const wrong = useMemo(() => collectWrongQuestions(), [tick]);
  const overlay = useMemo(() => loadWrongOverlay(), [tick]);
  const queue = useMemo(() => loadRevisionQueue(), [tick]);
  const rewards = useMemo(() => loadRewards(), [tick]);
  const progress = useMemo(() => deriveProgress(), [tick]);
  const lvl = levelForXp(game.xp);
  const nextXp = xpForLevel(lvl + 1);
  const curXp = xpForLevel(lvl);
  const lvlPct = nextXp > curXp ? Math.round(((game.xp - curXp) / (nextXp - curXp)) * 100) : 100;
  const totalMin = submitted.reduce((s, a) => s + Math.round((a.durationUsedSec || 0) / 60), 0);
  const avgAcc = submitted.length ? Math.round(submitted.reduce((s, a) => s + (a.accuracy || 0), 0) / submitted.length) : 0;
  const me = {
    name: user?.user_metadata?.full_name || user?.email?.split("@")[0] || "You",
    xp: game.xp, accuracy: avgAcc, hours: Math.round(totalMin / 60),
    mocks: submitted.length, streak: game.streak,
  };
  const wrongActive = wrong.filter((w) => !overlay.mastered[w.qid]);

  return (
    <AppShell>
      <PageCanvas>
      <div className="space-y-6">
        <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-soft text-brand text-xs font-semibold mb-2">
              <Trophy className="size-3" /> Competitive Hub
            </div>
            <h1 className="font-heading text-3xl md:text-4xl font-bold tracking-tight">Compete. Revise. Win.</h1>
            <p className="text-muted-foreground text-sm mt-1">
              Wrong-question bank, revision queue, leaderboards, challenges, rewards, and mock history — in one place.
            </p>
          </div>
          <button onClick={refresh} className="inline-flex items-center gap-1 px-3 h-9 rounded-xl border border-border bg-card text-sm font-medium hover:bg-muted">
            <RefreshCw className="size-4" /> Refresh
          </button>
        </header>

        <Tabs value={tab} onChange={setTab} />

        {tab === "overview" && (
          <Overview
            me={me} game={game} lvlPct={lvlPct} curXp={curXp} nextXp={nextXp}
            wrongCount={wrongActive.length} queueCount={queue.filter((q) => q.status === "pending").length}
            rewardsCoins={rewards.coins} progress={progress}
            onTab={setTab}
          />
        )}
        {tab === "wrong" && <WrongBank rows={wrong} overlay={overlay} onChange={refresh} />}
        {tab === "revision" && <RevisionQueueView queue={queue} onChange={refresh} />}
        {tab === "leaderboards" && <Leaderboards me={me} />}
        {tab === "challenges" && <ChallengesView progress={progress} onClaim={refresh} />}
        {tab === "achievements" && <AchievementsView />}
        {tab === "rewards" && <RewardsCenter game={game} rewards={rewards} lvlPct={lvlPct} lvl={lvl} />}
        {tab === "history" && <HistoryView tests={tests} attempts={attempts} onChange={refresh} />}
      </div>
          </PageCanvas>
    </AppShell>
  );
}

/* ---------------- Tabs ---------------- */
function Tabs({ value, onChange }: { value: Tab; onChange: (v: Tab) => void }) {
  const items: { v: Tab; l: string; icon: any; badge?: number }[] = [
    { v: "overview", l: "Overview", icon: Sparkles },
    { v: "wrong", l: "Wrong Bank", icon: AlertCircle },
    { v: "revision", l: "Revision", icon: RefreshCw },
    { v: "leaderboards", l: "Leaderboards", icon: Crown },
    { v: "challenges", l: "Challenges", icon: Flame },
    { v: "achievements", l: "Achievements", icon: Medal },
    { v: "rewards", l: "Rewards", icon: Coins },
    { v: "history", l: "History", icon: BookOpenCheck },
  ];
  return (
    <div className="flex gap-1 overflow-x-auto bg-muted/40 p-1 rounded-2xl border border-border">
      {items.map((i) => {
        const active = value === i.v;
        return (
          <button key={i.v} onClick={() => onChange(i.v)} className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition ${active ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
            <i.icon className="size-4" /> {i.l}
          </button>
        );
      })}
    </div>
  );
}

/* ---------------- Overview ---------------- */
function Overview({ me, game, lvlPct, curXp, nextXp, wrongCount, queueCount, rewardsCoins, progress, onTab }: any) {
  return (
    <div className="grid lg:grid-cols-3 gap-4">
      <Card className="lg:col-span-2 bg-gradient-to-br from-brand to-violet-600 text-white border-0">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-xs uppercase tracking-wider opacity-80">Level {levelForXp(game.xp)}</div>
            <div className="font-heading text-3xl font-bold">{game.xp.toLocaleString()} XP</div>
            <div className="text-xs opacity-80 mt-1">{nextXp - game.xp} XP to level {levelForXp(game.xp) + 1}</div>
          </div>
          <div className="text-right">
            <div className="text-xs uppercase tracking-wider opacity-80 flex items-center gap-1"><Flame className="size-3" /> Streak</div>
            <div className="font-heading text-3xl font-bold">{game.streak}d</div>
          </div>
        </div>
        <div className="h-2 bg-white/20 rounded-full overflow-hidden mt-4"><div className="h-full bg-white transition-all" style={{ width: `${lvlPct}%` }} /></div>
        <div className="grid grid-cols-4 gap-2 mt-4">
          <Mini label="Accuracy" v={`${me.accuracy}%`} />
          <Mini label="Mocks" v={me.mocks} />
          <Mini label="Hours" v={me.hours} />
          <Mini label="Coins" v={rewardsCoins} />
        </div>
      </Card>

      <Card>
        <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Today's challenge</div>
        <div className="font-semibold mb-1">{DAILY_CHALLENGES[0].title}</div>
        <ProgressBar value={progress.dailyMocks} max={DAILY_CHALLENGES[0].goal} />
        <button onClick={() => onTab("challenges")} className="mt-3 w-full text-sm font-semibold text-brand inline-flex items-center justify-center gap-1">View all challenges <ChevronRight className="size-4" /></button>
      </Card>

      <QuickWidget icon={AlertCircle} title="Wrong-question bank" value={wrongCount} desc="Active questions to revisit" tone="rose" onClick={() => onTab("wrong")} />
      <QuickWidget icon={RefreshCw} title="Revision queue" value={queueCount} desc="Items pending" tone="brand" onClick={() => onTab("revision")} />
      <QuickWidget icon={Crown} title="Your rank" value={"#" + Math.max(1, 13 - Math.floor(game.xp / 200))} desc="Weekly leaderboard" tone="amber" onClick={() => onTab("leaderboards")} />

      <Card className="lg:col-span-3">
        <h3 className="font-bold mb-2 text-sm">Continue with</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          <QuickLink to="/ai/mock-tests" icon={GraduationCap} label="New mock test" />
          <QuickLink to="/analytics" icon={BarChart3} label="Performance analytics" />
          <QuickLink to="/ai/nova" icon={Sparkles} label="Ask Raman" />
          <QuickLink to="/notes/workspace" icon={FileText} label="Generate notes" />
          <QuickLink to="/ai/flashcards-studio" icon={Layers} label="Flashcards" />
          <QuickLink to="/ai/study-planner" icon={CalendarDays} label="Study planner" />
          <QuickLink to="/mind-maps" icon={Network} label="Mind maps" />
          <QuickLink to="/certificates" icon={Trophy} label="Certificates" />
        </div>
      </Card>
    </div>
  );
}

/* ---------------- Wrong Bank ---------------- */
function WrongBank({ rows, overlay, onChange }: { rows: WrongRow[]; overlay: ReturnType<typeof loadWrongOverlay>; onChange: () => void }) {
  const [q, setQ] = useState("");
  const [subject, setSubject] = useState("all");
  const [chapter, setChapter] = useState("all");
  const [topic, setTopic] = useState("all");
  const [diff, setDiff] = useState("all");
  const [showMastered, setShowMastered] = useState(false);
  const [openQ, setOpenQ] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const subjects = Array.from(new Set(rows.map((r) => r.subject)));
  const chapters = Array.from(new Set(rows.map((r) => r.chapter)));
  const topics = Array.from(new Set(rows.map((r) => r.topic)));

  const filtered = rows.filter((r) => {
    if (!showMastered && overlay.mastered[r.qid]) return false;
    if (q && !r.question.prompt.toLowerCase().includes(q.toLowerCase())) return false;
    if (subject !== "all" && r.subject !== subject) return false;
    if (chapter !== "all" && r.chapter !== chapter) return false;
    if (topic !== "all" && r.topic !== topic) return false;
    if (diff !== "all" && r.difficulty !== diff) return false;
    return true;
  });

  function toggleMastered(qid: string) {
    const o = loadWrongOverlay();
    o.mastered = { ...o.mastered, [qid]: !o.mastered[qid] };
    saveWrongOverlay(o);
    if (o.mastered[qid]) grantReward("Mastered a wrong question", 5, 15);
    onChange();
  }
  function toggleBookmark(qid: string) {
    const o = loadWrongOverlay();
    o.bookmarks = { ...o.bookmarks, [qid]: !o.bookmarks[qid] };
    saveWrongOverlay(o);
    onChange();
  }
  function markRevised(qid: string) {
    const o = loadWrongOverlay();
    o.revisedAt = { ...o.revisedAt, [qid]: Date.now() };
    saveWrongOverlay(o);
    grantReward("Revised a question", 2, 8);
    onChange();
  }
  function setNote(qid: string, v: string) {
    const o = loadWrongOverlay();
    o.notes = { ...o.notes, [qid]: v };
    saveWrongOverlay(o);
  }
  function exportCsv() {
    const head = ["Subject", "Chapter", "Topic", "Difficulty", "Question", "Your answer", "Correct answer", "Marks lost"];
    const lines = [head.join(","), ...filtered.map((r) => [r.subject, r.chapter, r.topic, r.difficulty, q1(r.question.prompt), q1(r.studentAnswer), q1(r.correctAnswer), r.marksLost].join(","))];
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `wrong-questions-${Date.now()}.csv`; a.click();
  }

  return (
    <div className="space-y-3">
      <Card>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search wrong questions…" className="w-full pl-9 pr-3 h-9 rounded-xl border border-border bg-card text-sm" />
          </div>
          <Select value={subject} onChange={setSubject} options={[{ v: "all", l: "All subjects" }, ...subjects.map((s) => ({ v: s, l: s }))]} />
          <Select value={chapter} onChange={setChapter} options={[{ v: "all", l: "All chapters" }, ...chapters.map((s) => ({ v: s, l: s }))]} />
          <Select value={topic} onChange={setTopic} options={[{ v: "all", l: "All topics" }, ...topics.map((s) => ({ v: s, l: s }))]} />
          <Select value={diff} onChange={setDiff} options={[{ v: "all", l: "All difficulty" }, { v: "easy", l: "Easy" }, { v: "medium", l: "Medium" }, { v: "hard", l: "Hard" }]} />
          <label className="inline-flex items-center gap-1 text-xs text-muted-foreground"><input type="checkbox" checked={showMastered} onChange={(e) => setShowMastered(e.target.checked)} /> Show mastered</label>
          <button onClick={exportCsv} className="ml-auto inline-flex items-center gap-1 px-3 h-9 rounded-xl border border-border bg-card text-sm font-medium hover:bg-muted"><Download className="size-4" /> Export</button>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <Card className="text-center py-12">
          <div className="size-12 mx-auto rounded-2xl bg-emerald-100 text-emerald-700 grid place-items-center mb-3"><CheckCircle2 className="size-6" /></div>
          <h3 className="font-heading text-lg font-bold mb-1">All clear!</h3>
          <p className="text-sm text-muted-foreground">No wrong questions match your filters.</p>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((r) => {
            const open = openQ === r.qid;
            const mastered = overlay.mastered[r.qid];
            const bookmarked = overlay.bookmarks[r.qid];
            const revisedAt = overlay.revisedAt[r.qid];
            return (
              <Card key={r.qid} className={`${mastered ? "opacity-60" : ""}`}>
                <div className="flex items-start gap-3">
                  <button onClick={() => toggleMastered(r.qid)} className={`mt-1 size-5 shrink-0 rounded-md border-2 grid place-items-center ${mastered ? "bg-emerald-500 border-emerald-500 text-white" : "border-border"}`}>
                    {mastered && <CheckCircle2 className="size-3" />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1 text-[10px] mb-1">
                      <Chip label={r.subject} />
                      <Chip label={r.chapter} />
                      <Chip label={r.topic} />
                      <Chip label={r.difficulty} tone={r.difficulty === "hard" ? "rose" : r.difficulty === "medium" ? "amber" : "emerald"} />
                      <span className="ml-auto text-muted-foreground text-[10px]">{new Date(r.attemptedAt).toLocaleDateString()}</span>
                    </div>
                    <button onClick={() => setOpenQ(open ? null : r.qid)} className="text-left text-sm font-medium hover:text-brand">{r.question.prompt}</button>
                    {open && (
                      <div className="mt-3 space-y-3 text-sm">
                        <div className="grid md:grid-cols-2 gap-2">
                          <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-900"><span className="text-[10px] uppercase font-bold">Your answer</span><div>{r.studentAnswer || "—"}</div></div>
                          <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900"><span className="text-[10px] uppercase font-bold">Correct answer</span><div>{r.correctAnswer}</div></div>
                        </div>
                        <div className="p-2 rounded-lg bg-muted/50 text-xs text-muted-foreground"><strong>Explanation:</strong> {r.question.explanation}</div>
                        <textarea defaultValue={overlay.notes[r.qid] || ""} onBlur={(e) => setNote(r.qid, e.target.value)} placeholder="Personal note…" className="w-full p-2 rounded-lg border border-border bg-card text-sm" rows={2} />
                        <div className="flex flex-wrap gap-2">
                          <ActionPill icon={RefreshCw} label="Retry" onClick={() => markRevised(r.qid)} />
                          <ActionPill icon={CheckCircle2} label="Mark revised" onClick={() => markRevised(r.qid)} />
                          <ActionPill icon={Bookmark} label={bookmarked ? "Bookmarked" : "Bookmark"} active={bookmarked} onClick={() => toggleBookmark(r.qid)} />
                          
                          <Link to="/ai/nova" className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border bg-card text-xs font-semibold hover:bg-muted"><Sparkles className="size-3.5" /> Ask Raman</Link>
                          <Link to="/notes/workspace" className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border bg-card text-xs font-semibold hover:bg-muted"><FileText className="size-3.5" /> Notes</Link>
                        </div>
                        {revisedAt && <div className="text-[10px] text-muted-foreground">Last revised {new Date(revisedAt).toLocaleString()}</div>}
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
function q1(s: string) { return `"${(s || "").replace(/"/g, '""').replace(/\n/g, " ")}"`; }

/* ---------------- Revision queue ---------------- */
function RevisionQueueView({ queue, onChange }: { queue: RevisionItem[]; onChange: () => void }) {
  const [bucket, setBucket] = useState<"today" | "tomorrow" | "week" | "month" | "all">("today");
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400_000).toISOString().slice(0, 10);
  const weekEnd = new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10);
  const monthEnd = new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10);
  const active = queue.filter((q) => q.status !== "archived").sort((a, b) => prioRank(a.priority) - prioRank(b.priority) || a.dueDate.localeCompare(b.dueDate));
  const visible = active.filter((q) => {
    if (q.status === "archived") return false;
    if (bucket === "today") return q.dueDate <= today;
    if (bucket === "tomorrow") return q.dueDate === tomorrow;
    if (bucket === "week") return q.dueDate <= weekEnd;
    if (bucket === "month") return q.dueDate <= monthEnd;
    return true;
  });

  function update(id: string, patch: Partial<RevisionItem>) {
    const next = queue.map((q) => q.id === id ? { ...q, ...patch } : q);
    saveRevisionQueue(next);
    onChange();
  }
  function addManual() {
    const title = prompt("Revision item title?");
    if (!title) return;
    const item: RevisionItem = { id: crypto.randomUUID(), title, priority: "medium", dueDate: today, status: "pending", source: "manual", createdAt: Date.now() };
    saveRevisionQueue([item, ...queue]);
    onChange();
  }

  const byPriority = (p: Priority) => active.filter((q) => q.priority === p && q.status === "pending").length;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        <PrioCard label="High priority" count={byPriority("high")} tone="rose" />
        <PrioCard label="Medium priority" count={byPriority("medium")} tone="amber" />
        <PrioCard label="Low priority" count={byPriority("low")} tone="emerald" />
      </div>
      <Card>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented value={bucket} onChange={(v) => setBucket(v as any)} options={[
            { v: "today", l: "Today" }, { v: "tomorrow", l: "Tomorrow" }, { v: "week", l: "This week" }, { v: "month", l: "This month" }, { v: "all", l: "All" },
          ]} />
          <button onClick={() => { autoSyncRevisionQueue(); onChange(); }} className="inline-flex items-center gap-1 px-3 h-9 rounded-xl border border-border text-sm font-medium hover:bg-muted"><RefreshCw className="size-4" /> Auto-sync from wrong bank</button>
          <button onClick={addManual} className="ml-auto inline-flex items-center gap-1 px-3 h-9 rounded-xl bg-brand text-brand-foreground text-sm font-semibold"><Plus className="size-4" /> Add</button>
        </div>
      </Card>
      {visible.length === 0 ? (
        <Card className="text-center py-12 text-muted-foreground text-sm">No revision items in this view.</Card>
      ) : (
        <div className="space-y-2">
          {visible.map((q) => (
            <Card key={q.id}>
              <div className="flex items-center gap-3">
                <span className={`size-2.5 rounded-full shrink-0 ${q.priority === "high" ? "bg-rose-500" : q.priority === "medium" ? "bg-amber-500" : "bg-emerald-500"}`} />
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm truncate">{q.title}</div>
                  <div className="text-[11px] text-muted-foreground flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1"><CalendarDays className="size-3" /> {q.dueDate}</span>
                    {q.subject && <Chip label={q.subject} />}
                    {q.status === "done" && <Chip label="Done" tone="emerald" />}
                    {q.status === "skipped" && <Chip label="Skipped" tone="amber" />}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Select small value={q.priority} onChange={(v) => update(q.id, { priority: v as Priority })} options={[{ v: "high", l: "High" }, { v: "medium", l: "Med" }, { v: "low", l: "Low" }]} />
                  <input type="date" value={q.dueDate} onChange={(e) => update(q.id, { dueDate: e.target.value })} className="h-8 px-2 rounded-lg border border-border bg-card text-xs" />
                  <IconBtn icon={CheckCircle2} title="Complete" onClick={() => { update(q.id, { status: "done", completedAt: Date.now() }); grantReward("Revision complete", 10, 25); }} />
                  <IconBtn icon={SkipForward} title="Skip" onClick={() => update(q.id, { status: "skipped" })} />
                  <IconBtn icon={Archive} title="Archive" onClick={() => update(q.id, { status: "archived" })} />
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
function prioRank(p: Priority) { return p === "high" ? 0 : p === "medium" ? 1 : 2; }

/* ---------------- Leaderboards ---------------- */
function Leaderboards({ me }: { me: { name: string; xp: number; accuracy: number; hours: number; mocks: number; streak: number } }) {
  const scopes = [
    { v: "daily", l: "Daily" }, { v: "weekly", l: "Weekly" }, { v: "monthly", l: "Monthly" },
    { v: "subject", l: "Subject" }, { v: "school", l: "School" }, { v: "coaching", l: "Coaching" },
    { v: "city", l: "City" }, { v: "state", l: "State" }, { v: "national", l: "National" },
    { v: "friends", l: "Friends" },
  ];
  const [scope, setScope] = useState("weekly");
  const rows = useMemo(() => fakeLeaderboard(scope, me), [scope, me]);
  const isPlaceholder = !["daily", "weekly", "monthly", "subject"].includes(scope);
  return (
    <div className="space-y-3">
      <Card>
        <div className="flex flex-wrap gap-1">
          {scopes.map((s) => (
            <button key={s.v} onClick={() => setScope(s.v)} className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${scope === s.v ? "bg-brand text-brand-foreground" : "bg-muted/40 hover:bg-muted text-muted-foreground"}`}>{s.l}</button>
          ))}
        </div>
        {isPlaceholder && <div className="mt-3 text-xs px-3 py-2 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">Showing sample data — {scope} leaderboard activates when more learners join your group.</div>}
      </Card>
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground border-b border-border">
                <th className="py-2 pr-3">Rank</th>
                <th className="py-2 pr-3">Learner</th>
                <th className="py-2 pr-3">XP</th>
                <th className="py-2 pr-3">Accuracy</th>
                <th className="py-2 pr-3">Hours</th>
                <th className="py-2 pr-3">Mocks</th>
                <th className="py-2 pr-3">Streak</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.name}-${r.rank}`} className={`border-b border-border/50 ${r.isYou ? "bg-brand-soft/40 font-semibold" : ""}`}>
                  <td className="py-2 pr-3">
                    {r.rank <= 3 ? (
                      <span className={`inline-flex size-6 rounded-full grid place-items-center text-[11px] font-bold ${r.rank === 1 ? "bg-amber-400 text-amber-950" : r.rank === 2 ? "bg-slate-300 text-slate-800" : "bg-orange-400 text-orange-950"}`}>{r.rank}</span>
                    ) : `#${r.rank}`}
                  </td>
                  <td className="py-2 pr-3">{r.name}{r.isYou && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-brand text-brand-foreground">You</span>}</td>
                  <td className="py-2 pr-3">{r.xp.toLocaleString()}</td>
                  <td className="py-2 pr-3">{r.accuracy}%</td>
                  <td className="py-2 pr-3">{r.hours}h</td>
                  <td className="py-2 pr-3">{r.mocks}</td>
                  <td className="py-2 pr-3 inline-flex items-center gap-1"><Flame className="size-3 text-orange-500" />{r.streak}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

/* ---------------- Challenges ---------------- */
function ChallengesView({ progress, onClaim }: { progress: ReturnType<typeof deriveProgress>; onClaim: () => void }) {
  function mapValue(metric: string) {
    if (metric === "quizzes" || metric === "mocks") return progress.dailyMocks;
    if (metric === "minutes") return progress.dailyMin;
    if (metric === "day_xp") return progress.dailyXp;
    if (metric === "week_quizzes") return progress.weeklyMocks;
    if (metric === "week_xp") return Math.round(progress.weeklyHours * 100);
    if (metric === "week_subjects") return Math.min(5, Math.round(progress.weeklyMocks / 2));
    if (metric === "week_revision") return 0;
    return 0;
  }
  function claim(reason: string, xp: number, coins: number) {
    grantReward(reason, coins, xp);
    onClaim();
  }
  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-heading font-bold mb-2 text-sm">Daily challenges</h3>
        <div className="grid md:grid-cols-2 gap-2">
          {DAILY_CHALLENGES.map((c) => {
            const v = mapValue(c.metric);
            const done = v >= c.goal;
            return (
              <Card key={c.id}>
                <div className="flex items-center gap-3">
                  <span className="size-10 rounded-xl bg-brand-soft text-brand grid place-items-center text-lg">{c.icon}</span>
                  <div className="flex-1">
                    <div className="text-sm font-semibold">{c.title}</div>
                    <div className="text-[11px] text-muted-foreground mb-1">{Math.min(v, c.goal)} / {c.goal} · {c.xp} XP + 5 coins</div>
                    <ProgressBar value={v} max={c.goal} />
                  </div>
                  <button disabled={!done} onClick={() => claim(`Daily: ${c.title}`, c.xp, 5)} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${done ? "bg-emerald-500 text-white" : "bg-muted text-muted-foreground"}`}>{done ? "Claim" : "Locked"}</button>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
      <div>
        <h3 className="font-heading font-bold mb-2 text-sm">Weekly challenges</h3>
        <div className="grid md:grid-cols-2 gap-2">
          {WEEKLY_CHALLENGES.map((c) => {
            const v = mapValue(c.metric);
            const done = v >= c.goal;
            return (
              <Card key={c.id}>
                <div className="flex items-center gap-3">
                  <span className="size-10 rounded-xl bg-violet-100 text-violet-700 grid place-items-center text-lg">{c.icon}</span>
                  <div className="flex-1">
                    <div className="text-sm font-semibold">{c.title}</div>
                    <div className="text-[11px] text-muted-foreground mb-1">{Math.min(v, c.goal)} / {c.goal} · {c.xp} XP + 25 coins</div>
                    <ProgressBar value={v} max={c.goal} />
                  </div>
                  <button disabled={!done} onClick={() => claim(`Weekly: ${c.title}`, c.xp, 25)} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${done ? "bg-emerald-500 text-white" : "bg-muted text-muted-foreground"}`}>{done ? "Claim" : "Locked"}</button>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Achievements ---------------- */
function AchievementsView() {
  const prog = useMemo(() => deriveAchievementProgress(), []);
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {COMPETE_ACHIEVEMENTS.map((a) => {
        const p = prog.find((x) => x.key === a.key)!;
        const unlocked = p.cur >= a.goal;
        return (
          <Card key={a.key} className={unlocked ? "bg-gradient-to-br from-amber-50 to-yellow-50 border-amber-200" : ""}>
            <div className="flex items-start gap-3">
              <div className={`size-12 rounded-2xl grid place-items-center text-2xl ${unlocked ? "bg-amber-400/30" : "bg-muted grayscale opacity-60"}`}>{a.icon}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h4 className="font-bold text-sm">{a.name}</h4>
                  {unlocked && <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500 text-white font-bold">UNLOCKED</span>}
                </div>
                <p className="text-xs text-muted-foreground mb-2">{a.desc}</p>
                <ProgressBar value={Math.min(p.cur, a.goal)} max={a.goal} />
                <div className="flex items-center justify-between mt-2 text-[11px]">
                  <span className="font-semibold text-brand">+{a.xp} XP</span>
                  <div className="flex items-center gap-1">
                    {unlocked && p.unlockedAt && <span className="text-muted-foreground">{new Date(p.unlockedAt).toLocaleDateString()}</span>}
                    {unlocked && <button onClick={() => share(a.name)} className="inline-flex items-center gap-1 text-brand font-semibold"><Share2 className="size-3" /> Share</button>}
                  </div>
                </div>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
function share(name: string) {
  const text = `I unlocked "${name}" on Anusandhan! 🎉`;
  if (navigator.share) navigator.share({ title: "Anusandhan achievement", text }).catch(() => {});
  else { navigator.clipboard?.writeText(text); alert("Copied to clipboard!"); }
}

/* ---------------- Rewards center ---------------- */
function RewardsCenter({ game, rewards, lvlPct, lvl }: { game: ReturnType<typeof loadGame>; rewards: ReturnType<typeof loadRewards>; lvlPct: number; lvl: number }) {
  const prog = useMemo(() => deriveAchievementProgress(), []);
  const unlockedCount = prog.filter((p) => p.cur >= p.goal).length;
  return (
    <div className="space-y-3">
      <div className="grid md:grid-cols-4 gap-3">
        <Stat icon={Sparkles} label="Total XP" value={game.xp.toLocaleString()} tone="brand" />
        <Stat icon={Coins} label="Coins" value={rewards.coins} tone="amber" placeholder />
        <Stat icon={Award} label="Level" value={lvl} tone="violet" />
        <Stat icon={Flame} label="Streak" value={`${game.streak}d`} tone="orange" />
        <Stat icon={Medal} label="Achievements" value={`${unlockedCount}/${COMPETE_ACHIEVEMENTS.length}`} tone="emerald" />
        <Stat icon={Trophy} label="Certificates" value={<Link to="/certificates" className="underline">View</Link>} tone="amber" />
      </div>
      <Card>
        <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Progress to level {lvl + 1}</div>
        <ProgressBar value={lvlPct} max={100} />
      </Card>
      <Card>
        <h4 className="font-bold mb-2 text-sm">Recent reward activity</h4>
        {rewards.history.length === 0 ? (
          <div className="text-xs text-muted-foreground">No rewards yet — complete a challenge or master a wrong question to earn coins and XP.</div>
        ) : (
          <ul className="divide-y divide-border">
            {rewards.history.slice(0, 12).map((h, i) => (
              <li key={i} className="py-2 flex items-center gap-3 text-sm">
                <Coins className="size-4 text-amber-500" />
                <span className="flex-1">{h.reason}</span>
                <span className="text-xs text-emerald-600 font-semibold">+{h.xp} XP</span>
                <span className="text-xs text-amber-600 font-semibold">+{h.coins} c</span>
                <span className="text-[10px] text-muted-foreground">{new Date(h.at).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

/* ---------------- History ---------------- */
function HistoryView({ tests, attempts, onChange }: { tests: MockTest[]; attempts: ReturnType<typeof loadAttempts>; onChange: () => void }) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"recent" | "title" | "score">("recent");
  const [filter, setFilter] = useState<"all" | "pinned" | "archived" | "favorites">("all");
  const overlay = loadHistoryOverlay();

  function toggleFav(id: string) {
    const o = loadHistoryOverlay();
    const next = { ...o.favorites };
    if (next[id]) delete next[id]; else next[id] = true;
    o.favorites = next;
    saveHistoryOverlay(o);
    onChange();
  }


  let rows = tests.map((t) => {
    const aList = attempts.filter((a) => a.testId === t.id);
    const last = aList.sort((a, b) => (b.submittedAt || b.startedAt) - (a.submittedAt || a.startedAt))[0];
    const unfinished = aList.find((a) => a.status === "in_progress");
    return { t, last, aList, unfinished };
  });
  if (q) rows = rows.filter((r) => r.t.title.toLowerCase().includes(q.toLowerCase()));
  if (filter === "pinned") rows = rows.filter((r) => r.t.pinned);
  if (filter === "archived") rows = rows.filter((r) => r.t.archived);
  else if (filter !== "favorites") rows = rows.filter((r) => !r.t.archived);
  if (filter === "favorites") rows = rows.filter((r) => overlay.favorites[r.t.id]);
  rows.sort((a, b) => {
    if (sort === "title") return a.t.title.localeCompare(b.t.title);
    if (sort === "score") return (b.last?.score || 0) - (a.last?.score || 0);
    return (b.t.updatedAt || 0) - (a.t.updatedAt || 0);
  });

  return (
    <div className="space-y-3">
      <Card>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tests…" className="w-full pl-9 pr-3 h-9 rounded-xl border border-border bg-card text-sm" />
          </div>
          <Segmented value={filter} onChange={(v) => setFilter(v as any)} options={[{ v: "all", l: "All" }, { v: "pinned", l: "Pinned" }, { v: "favorites", l: "Favorites" }, { v: "archived", l: "Archived" }]} />
          <Select value={sort} onChange={(v) => setSort(v as any)} options={[{ v: "recent", l: "Recent" }, { v: "title", l: "Title" }, { v: "score", l: "Score" }]} />
          <Link to="/ai/mock-tests" className="ml-auto inline-flex items-center gap-1 px-3 h-9 rounded-xl bg-brand text-brand-foreground text-sm font-semibold"><Plus className="size-4" /> New test</Link>
        </div>
      </Card>
      {rows.length === 0 ? (
        <Card className="text-center py-12 text-sm text-muted-foreground">No tests match.</Card>
      ) : (
        <div className="space-y-2">
          {rows.map(({ t, last, aList, unfinished }) => (
            <Card key={t.id}>
              <div className="flex flex-wrap items-center gap-3">
                <button onClick={() => { pinTest(t.id, !t.pinned); onChange(); }} className={`size-8 grid place-items-center rounded-lg ${t.pinned ? "text-brand bg-brand-soft" : "text-muted-foreground hover:bg-muted"}`}><Pin className="size-4" /></button>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h4 className="font-semibold truncate">{t.title}</h4>
                    {t.archived && <Chip label="Archived" tone="amber" />}
                    {unfinished && <Chip label="In progress" tone="rose" />}
                  </div>
                  <div className="text-[11px] text-muted-foreground flex items-center gap-2 flex-wrap">
                    <Chip label={t.exam.toUpperCase()} />
                    <span>{t.questions.length} Q · {t.durationMinutes} min</span>
                    <span>{aList.length} attempts</span>
                    {last?.score != null && <span>Last: {last.score}/{last.maxScore} ({last.accuracy}%)</span>}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <IconBtn icon={Star} title="Favorite" onClick={() => toggleFav(t.id)} active={overlay.favorites[t.id]} />
                  <IconBtn icon={Pencil} title="Rename" onClick={() => { const n = prompt("New title", t.title); if (n) { renameTest(t.id, n); onChange(); } }} />
                  <IconBtn icon={Copy} title="Duplicate" onClick={() => { duplicateTest(t.id); onChange(); }} />
                  <IconBtn icon={Archive} title="Archive" onClick={() => { archiveTest(t.id, !t.archived); onChange(); }} />
                  <IconBtn icon={Trash2} title="Delete" onClick={() => { if (confirm("Delete this test and its attempts?")) { deleteTest(t.id); onChange(); } }} />
                  <Link to="/ai/mock-tests" className="ml-1 inline-flex items-center gap-1 px-3 h-8 rounded-lg bg-brand text-brand-foreground text-xs font-semibold">{unfinished ? "Resume" : "Open"}</Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- Primitives ---------------- */
function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`bg-card border border-border rounded-2xl p-4 ${className}`}>{children}</div>;
}
function Stat({ icon: Icon, label, value, tone = "brand", placeholder }: any) {
  const tones: Record<string, string> = {
    brand: "text-brand bg-brand-soft", amber: "text-amber-700 bg-amber-100",
    violet: "text-violet-700 bg-violet-100", emerald: "text-emerald-700 bg-emerald-100",
    rose: "text-rose-700 bg-rose-100", orange: "text-orange-700 bg-orange-100",
  };
  return (
    <Card>
      <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-muted-foreground mb-1">
        <span className={`size-6 rounded-lg grid place-items-center ${tones[tone] || tones.brand}`}><Icon className="size-3.5" /></span>
        {label}
        {placeholder && <span className="ml-auto text-[8px] px-1 py-0.5 rounded bg-amber-100 text-amber-700 font-bold">PLACEHOLDER</span>}
      </div>
      <div className="text-xl font-bold">{value}</div>
    </Card>
  );
}
function Mini({ label, v }: { label: string; v: any }) {
  return <div className="bg-white/15 rounded-lg p-2 text-center"><div className="font-bold text-sm">{v}</div><div className="text-[10px] opacity-80">{label}</div></div>;
}
function ProgressBar({ value, max }: { value: number; max: number }) {
  const p = Math.max(0, Math.min(100, Math.round((value / Math.max(1, max)) * 100)));
  return <div className="h-1.5 bg-muted rounded-full overflow-hidden"><div className="h-full bg-brand transition-all" style={{ width: `${p}%` }} /></div>;
}
function Chip({ label, tone }: { label: string; tone?: "emerald" | "amber" | "rose" }) {
  const cls = tone === "emerald" ? "bg-emerald-100 text-emerald-700"
    : tone === "amber" ? "bg-amber-100 text-amber-700"
    : tone === "rose" ? "bg-rose-100 text-rose-700"
    : "bg-muted text-muted-foreground";
  return <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${cls}`}>{label}</span>;
}
function ActionPill({ icon: Icon, label, onClick, active, placeholder }: any) {
  return (
    <button onClick={onClick} className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border ${active ? "bg-brand text-brand-foreground border-brand" : "border-border bg-card hover:bg-muted"}`}>
      <Icon className="size-3.5" /> {label}
      {placeholder && <span className="text-[8px] px-1 rounded bg-amber-100 text-amber-700">AI</span>}
    </button>
  );
}
function IconBtn({ icon: Icon, title, onClick, active }: any) {
  return <button title={title} onClick={onClick} className={`size-8 grid place-items-center rounded-lg ${active ? "text-amber-500 bg-amber-100" : "text-muted-foreground hover:bg-muted"}`}><Icon className="size-4" /></button>;
}
function Select({ value, onChange, options, small }: { value: string; onChange: (v: string) => void; options: { v: string; l: string }[]; small?: boolean }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={`${small ? "h-8 text-xs" : "h-9 text-sm"} px-2 rounded-xl border border-border bg-card`}>
      {options.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
    </select>
  );
}
function Segmented({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: { v: string; l: string }[] }) {
  return (
    <div className="inline-flex bg-muted rounded-xl p-1 text-xs font-semibold">
      {options.map((o) => <button key={o.v} onClick={() => onChange(o.v)} className={`px-3 py-1.5 rounded-lg transition ${value === o.v ? "bg-card shadow-sm" : "text-muted-foreground"}`}>{o.l}</button>)}
    </div>
  );
}
function QuickWidget({ icon: Icon, title, value, desc, tone, onClick }: any) {
  const tones: Record<string, string> = { rose: "from-rose-50 to-white border-rose-200", brand: "from-blue-50 to-white border-blue-200", amber: "from-amber-50 to-white border-amber-200" };
  return (
    <button onClick={onClick} className={`text-left bg-gradient-to-br ${tones[tone]} border rounded-2xl p-4 hover:shadow-md transition`}>
      <Icon className="size-5 mb-2 text-foreground/70" />
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">{title}</div>
      <div className="text-2xl font-bold mt-1">{value}</div>
      <div className="text-xs text-muted-foreground">{desc}</div>
    </button>
  );
}
function QuickLink({ to, icon: Icon, label }: { to: string; icon: any; label: string }) {
  return <Link to={to} className="flex items-center gap-2 px-3 py-2 rounded-xl border border-border hover:bg-muted text-sm"><Icon className="size-4 text-brand" /> {label}</Link>;
}
function PrioCard({ label, count, tone }: { label: string; count: number; tone: "rose" | "amber" | "emerald" }) {
  const cls = tone === "rose" ? "bg-rose-50 border-rose-200 text-rose-700"
    : tone === "amber" ? "bg-amber-50 border-amber-200 text-amber-700"
    : "bg-emerald-50 border-emerald-200 text-emerald-700";
  return (
    <div className={`border rounded-2xl p-3 ${cls}`}>
      <div className="text-[11px] uppercase tracking-wider opacity-80 font-semibold">{label}</div>
      <div className="text-2xl font-bold">{count}</div>
    </div>
  );
}
