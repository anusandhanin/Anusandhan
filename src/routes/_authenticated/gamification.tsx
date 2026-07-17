import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Trophy, Flame, Sparkles, TrendingUp, Star, Award, Target, Calendar,
  Zap, Crown, MapPin, Globe, School, Users, Snowflake, Lock, CheckCircle2,
  BarChart3, Clock, BookOpen, Layers, Network, Image as ImageIcon, FileText,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import {
  ACHIEVEMENTS, DAILY_CHALLENGES, WEEKLY_CHALLENGES, TIER_STYLES,
  loadGame, saveGame, recordLogin, recordActivity, checkAchievements,
  xpForLevel, levelForXp, type GameState, type Achievement,
} from "@/lib/gamification";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/gamification")({
  head: () => ({ meta: [{ title: "Gamification — Anusandhan" }] }),
  component: GamificationHub,
});

function GamificationHub() {
  const [state, setState] = useState<GameState>(() => loadGame());
  const [animatedXp, setAnimatedXp] = useState(state.xp);
  const [tab, setTab] = useState<"overview" | "achievements" | "challenges" | "leaderboard" | "profile">("overview");
  const [unlockBurst, setUnlockBurst] = useState<Achievement | null>(null);

  // record login XP once per session
  useEffect(() => {
    const { s, gained } = recordLogin(state);
    if (gained > 0) {
      setState(s); saveGame(s);
      toast.success(`+${gained} XP — daily login!`, { icon: "✨" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // animate xp number
  useEffect(() => {
    if (animatedXp === state.xp) return;
    let raf = 0;
    const start = performance.now();
    const from = animatedXp, to = state.xp, dur = 700;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setAnimatedXp(Math.round(from + (to - from) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [state.xp]);

  const level = levelForXp(state.xp);
  const curLvlXp = xpForLevel(level);
  const nextLvlXp = xpForLevel(level + 1);
  const inLevel = state.xp - curLvlXp;
  const span = Math.max(1, nextLvlXp - curLvlXp);
  const pct = Math.min(100, Math.round((inLevel / span) * 100));

  const doActivity = (kind: any, metric?: string, label?: string) => {
    let { s, gained } = recordActivity(state, kind, metric);
    const ach = checkAchievements(s);
    s = ach.s;
    setState(s); saveGame(s);
    toast.success(`+${gained} XP — ${label || kind}`, { icon: "⚡" });
    if (ach.newly.length) {
      setUnlockBurst(ach.newly[0]);
      setTimeout(() => setUnlockBurst(null), 3500);
    }
  };

  const useFreeze = () => {
    if (state.freezeUsed) { toast.error("Streak freeze already used this season"); return; }
    const next = { ...state, freezeUsed: true };
    setState(next); saveGame(next);
    toast.success("🧊 Streak freeze activated");
  };

  const reset = () => {
    if (!confirm("Reset gamification progress?")) return;
    const empty = loadGame();
    const fresh = { ...empty, xp: 0, totals: {}, unlocked: [], streak: 0, longestStreak: 0, daysStudied: [], history: [], lastLogin: null, freezeUsed: false, challengesDone: {} };
    setState(fresh); saveGame(fresh);
  };

  return (
    <AppShell>
      <PageCanvas>
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white p-6 sm:p-8 mb-6">
        <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(circle at 20% 30%, white 1px, transparent 1px), radial-gradient(circle at 80% 70%, white 1px, transparent 1px)", backgroundSize: "40px 40px" }} />
        <div className="relative grid sm:grid-cols-[1fr_auto] gap-6 items-center">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest opacity-80 mb-1">Your journey</div>
            <h1 className="font-heading text-3xl sm:text-4xl font-extrabold">Level {level}</h1>
            <p className="text-white/80 mt-1">Keep going — every action earns XP, badges, and bragging rights.</p>
            <div className="mt-4 max-w-md">
              <div className="flex items-baseline justify-between text-xs mb-1.5">
                <span className="font-bold">{animatedXp.toLocaleString()} XP</span>
                <span className="opacity-80">{nextLvlXp.toLocaleString()} for Lv {level + 1}</span>
              </div>
              <div className="h-3 bg-white/20 rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-yellow-300 to-orange-300 transition-all duration-700" style={{ width: `${pct}%` }} />
              </div>
            </div>
          </div>
          <div className="flex gap-3">
            <StatPill icon={Flame} value={state.streak} label="Streak" accent="bg-orange-500" />
            <StatPill icon={Trophy} value={state.unlocked.length} label="Badges" accent="bg-amber-500" />
            <StatPill icon={Crown} value={level} label="Level" accent="bg-violet-500" />
          </div>
        </div>
      </section>

      {/* Tabs — mobile: edge-to-edge segmented scroller with snap, smooth scroll, animated active indicator */}
      <MobileTabs tab={tab} setTab={(v) => setTab(v as typeof tab)} />



      {tab === "overview" && <Overview state={state} level={level} doActivity={doActivity} useFreeze={useFreeze} reset={reset} />}
      {tab === "achievements" && <AchievementsGrid state={state} />}
      {tab === "challenges" && <ChallengesView state={state} />}
      {tab === "leaderboard" && <Leaderboards state={state} level={level} />}
      {tab === "profile" && <ProfileDashboard state={state} level={level} />}

      {unlockBurst && <UnlockBurst ach={unlockBurst} onClose={() => setUnlockBurst(null)} />}
          </PageCanvas>
    </AppShell>
  );
}

function StatPill({ icon: Icon, value, label, accent }: any) {
  return (
    <div className="bg-white/10 backdrop-blur rounded-2xl px-4 py-3 flex items-center gap-3 min-w-[110px]">
      <div className={`size-9 rounded-xl ${accent} grid place-items-center`}><Icon className="size-4 text-white" /></div>
      <div>
        <div className="font-heading text-xl font-extrabold leading-none">{value}</div>
        <div className="text-[10px] uppercase tracking-widest opacity-80 mt-1">{label}</div>
      </div>
    </div>
  );
}

const TABS = [
  { id: "overview", label: "Overview", short: "Overview", icon: BarChart3 },
  { id: "achievements", label: "Achievements", short: "Badges", icon: Award },
  { id: "challenges", label: "Challenges", short: "Quests", icon: Target },
  { id: "leaderboard", label: "Leaderboards", short: "Ranks", icon: Trophy },
  { id: "profile", label: "Profile", short: "Profile", icon: Users },
] as const;

function MobileTabs({ tab, setTab }: { tab: string; setTab: (v: string) => void }) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{ left: number; width: number } | null>(null);

  const updateIndicator = useCallback(() => {
    const scroller = scrollerRef.current;
    const btn = btnRefs.current[tab];
    if (!scroller || !btn) return;
    setIndicator({ left: btn.offsetLeft, width: btn.offsetWidth });
  }, [tab]);

  // Scroll active tab smoothly into view + reposition indicator on tab/resize.
  useEffect(() => {
    const btn = btnRefs.current[tab];
    btn?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    updateIndicator();
  }, [tab, updateIndicator]);

  useEffect(() => {
    const onResize = () => updateIndicator();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [updateIndicator]);

  return (
    <div className="relative mb-6 -mx-4 sm:mx-0">
      <div className="pointer-events-none absolute left-0 top-0 bottom-0 z-10 w-8 bg-gradient-to-r from-background to-transparent sm:hidden" />
      <div className="pointer-events-none absolute right-0 top-0 bottom-0 z-10 w-8 bg-gradient-to-l from-background to-transparent sm:hidden" />
      <div
        ref={scrollerRef}
        className="relative flex gap-1 bg-card border border-border sm:rounded-2xl p-1.5 overflow-x-auto scrollbar-hide snap-x snap-mandatory overscroll-x-contain px-4 sm:px-1.5 scroll-smooth"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        {/* Animated active pill */}
        {indicator && (
          <div
            className="pointer-events-none absolute top-1.5 bottom-1.5 rounded-xl bg-brand shadow-sm transition-all duration-300 ease-out"
            style={{ left: indicator.left, width: indicator.width }}
            aria-hidden
          />
        )}
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              ref={(el) => { btnRefs.current[t.id] = el; }}
              onClick={() => setTab(t.id)}
              aria-current={active ? "page" : undefined}
              className={`relative z-10 flex min-h-11 items-center justify-center gap-1.5 px-4 sm:px-5 py-2 rounded-xl text-sm font-semibold whitespace-nowrap transition-colors shrink-0 snap-center ${active ? "text-brand-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              <t.icon className="size-4 shrink-0" />
              <span className="sm:hidden">{t.short}</span>
              <span className="hidden sm:inline">{t.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Overview({ state, level, doActivity, useFreeze, reset }: any) {
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - i));
    return { key: d.toISOString().slice(0, 10), label: d.toLocaleDateString(undefined, { weekday: "short" }), studied: false };
  }).map((d) => ({ ...d, studied: state.daysStudied.includes(d.key) }));

  const monthStudied = state.daysStudied.filter((d: string) => d.startsWith(new Date().toISOString().slice(0, 7))).length;

  return (
    <div className="grid lg:grid-cols-3 gap-4">
      {/* Streak card */}
      <div className="lg:col-span-2 bg-card border border-border rounded-3xl p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Streak</div>
            <h2 className="font-heading text-2xl font-bold flex items-center gap-2 mt-1">
              <Flame className="size-6 text-orange-500 animate-pulse" /> {state.streak} day{state.streak === 1 ? "" : "s"}
            </h2>
          </div>
          <button onClick={useFreeze} disabled={state.freezeUsed}
            className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold border ${state.freezeUsed ? "border-border text-muted-foreground opacity-60" : "border-sky-300 bg-sky-50 text-sky-700 hover:bg-sky-100"}`}>
            <Snowflake className="size-4" /> {state.freezeUsed ? "Freeze used" : "Use streak freeze"}
          </button>
        </div>
        <div className="grid grid-cols-7 gap-2 mb-4">
          {last7.map((d) => (
            <div key={d.key} className="text-center">
              <div className={`aspect-square rounded-xl grid place-items-center text-xl transition ${d.studied ? "bg-gradient-to-br from-orange-400 to-red-500 text-white shadow-lg" : "bg-muted text-muted-foreground"}`}>
                {d.studied ? "🔥" : "·"}
              </div>
              <div className="text-[10px] font-bold uppercase mt-1 text-muted-foreground">{d.label}</div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-3 text-center">
          <MiniStat label="Longest" value={state.longestStreak} />
          <MiniStat label="This month" value={`${monthStudied}d`} />
          <MiniStat label="Total active" value={`${state.daysStudied.length}d`} />
        </div>
      </div>

      {/* Quick actions */}
      <div className="bg-card border border-border rounded-3xl p-6">
        <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3">Earn XP now</div>
        <div className="space-y-2">
          {[
            { k: "quiz_complete", m: "quizzes", label: "Complete a quiz", icon: BookOpen },
            { k: "note_create", m: "notes", label: "Generate notes", icon: FileText },
            { k: "flashcard_study", m: "flashcards", label: "Study flashcards", icon: Layers },
            { k: "mindmap_create", m: "mindmaps", label: "Create mind map", icon: Network },
            { k: "infographic_create", m: "infographics", label: "Create infographic", icon: ImageIcon },
            { k: "planner_task", m: "planner_tasks", label: "Finish planner task", icon: CheckCircle2 },
          ].map((a) => (
            <button key={a.k} onClick={() => doActivity(a.k, a.m, a.label)}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-muted text-left transition group">
              <a.icon className="size-4 text-brand" />
              <span className="text-sm font-medium flex-1">{a.label}</span>
              <span className="text-xs font-bold text-brand opacity-0 group-hover:opacity-100 transition">+XP</span>
            </button>
          ))}
        </div>
        <button onClick={reset} className="w-full mt-4 text-xs text-muted-foreground hover:text-destructive">Reset progress</button>
      </div>

      {/* Recent achievements */}
      <div className="lg:col-span-3 bg-card border border-border rounded-3xl p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Recent achievements</div>
            <h2 className="font-heading text-xl font-bold mt-1">{state.unlocked.length} of {ACHIEVEMENTS.length} unlocked</h2>
          </div>
        </div>
        {state.unlocked.length === 0 ? (
          <p className="text-sm text-muted-foreground">No achievements yet — complete actions to unlock your first badge.</p>
        ) : (
          <div className="flex flex-wrap gap-3">
            {state.unlocked.slice(-8).reverse().map((k: string) => {
              const a = ACHIEVEMENTS.find((x) => x.key === k);
              if (!a) return null;
              const s = TIER_STYLES[a.tier];
              return (
                <div key={k} className={`flex items-center gap-2 px-3 py-2 rounded-2xl bg-gradient-to-br ${s.bg} ring-2 ${s.ring}`}>
                  <span className="text-xl">{a.icon}</span>
                  <span className={`text-sm font-bold ${s.text}`}>{a.name}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function MiniStat({ label, value }: any) {
  return (
    <div className="bg-muted rounded-xl py-3">
      <div className="font-heading text-xl font-bold">{value}</div>
      <div className="text-[10px] font-bold uppercase text-muted-foreground tracking-widest mt-0.5">{label}</div>
    </div>
  );
}

// ---------- Achievements ----------
function AchievementsGrid({ state }: { state: GameState }) {
  const unlocked = new Set(state.unlocked);
  const tiers: Achievement["tier"][] = ["bronze", "silver", "gold", "platinum"];
  return (
    <div className="space-y-6">
      {tiers.map((tier) => {
        const list = ACHIEVEMENTS.filter((a) => a.tier === tier);
        return (
          <section key={tier}>
            <h2 className="font-heading text-lg font-bold capitalize mb-3 flex items-center gap-2">
              <Star className={`size-4 ${TIER_STYLES[tier].text}`} /> {tier}
              <span className="text-xs font-normal text-muted-foreground">
                {list.filter((a) => unlocked.has(a.key)).length} / {list.length}
              </span>
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {list.map((a) => {
                const got = unlocked.has(a.key);
                const cur = a.metric === "streak" ? state.streak : state.totals[a.metric] || 0;
                const pct = Math.min(100, Math.round((cur / a.goal) * 100));
                const s = TIER_STYLES[a.tier];
                return (
                  <div key={a.key}
                    className={`relative rounded-2xl p-4 border bg-gradient-to-br ${got ? `${s.bg} ${s.ring} ring-2` : "from-muted/50 to-muted/20 border-border opacity-70"} transition hover:scale-[1.02]`}>
                    {!got && <Lock className="size-3.5 absolute top-3 right-3 text-muted-foreground" />}
                    <div className={`text-3xl mb-2 ${got ? "" : "grayscale"}`}>{a.icon}</div>
                    <div className={`font-bold text-sm ${got ? s.text : ""}`}>{a.name}</div>
                    <div className="text-xs text-muted-foreground mt-0.5 mb-3 line-clamp-2">{a.desc}</div>
                    <div className="h-1.5 bg-white/60 dark:bg-black/30 rounded-full overflow-hidden">
                      <div className={`h-full ${got ? "bg-gradient-to-r from-amber-400 to-orange-500" : "bg-muted-foreground/40"}`} style={{ width: `${pct}%` }} />
                    </div>
                    <div className="text-[10px] font-bold text-muted-foreground mt-1">{Math.min(cur, a.goal)} / {a.goal}</div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

// ---------- Challenges ----------
function ChallengesView({ state }: { state: GameState }) {
  const today = new Date().toISOString().slice(0, 10);
  const done = new Set(state.challengesDone[today] || []);
  return (
    <div className="space-y-6">
      <section className="bg-card border border-border rounded-3xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-heading text-xl font-bold flex items-center gap-2"><Zap className="size-5 text-amber-500" /> Daily challenges</h2>
          <span className="text-xs text-muted-foreground">Resets at midnight</span>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          {DAILY_CHALLENGES.map((c) => {
            const cur = c.metric === "day_xp" ? 0 : state.totals[c.metric] || 0;
            const pct = Math.min(100, Math.round((cur / c.goal) * 100));
            const isDone = done.has(c.id) || cur >= c.goal;
            return (
              <div key={c.id} className={`p-4 rounded-2xl border ${isDone ? "border-success/40 bg-success/5" : "border-border bg-background"}`}>
                <div className="flex items-start gap-3">
                  <div className="text-2xl">{c.icon}</div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <div className="font-semibold text-sm">{c.title}</div>
                      <span className="text-xs font-bold text-brand">+{c.xp} XP</span>
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden mt-2">
                      <div className="h-full bg-gradient-to-r from-brand to-violet-500" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-1">{Math.min(cur, c.goal)} / {c.goal}</div>
                  </div>
                  {isDone && <CheckCircle2 className="size-5 text-success" />}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="bg-card border border-border rounded-3xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-heading text-xl font-bold flex items-center gap-2"><Calendar className="size-5 text-violet-500" /> Weekly challenges</h2>
          <span className="text-xs text-muted-foreground">Resets Sunday</span>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          {WEEKLY_CHALLENGES.map((c) => {
            const pct = 30;
            return (
              <div key={c.id} className="p-4 rounded-2xl border border-border bg-background">
                <div className="flex items-start gap-3">
                  <div className="text-2xl">{c.icon}</div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <div className="font-semibold text-sm">{c.title}</div>
                      <span className="text-xs font-bold text-brand">+{c.xp} XP</span>
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden mt-2">
                      <div className="h-full bg-gradient-to-r from-violet-500 to-fuchsia-500" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-1">In progress</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

// ---------- Leaderboards ----------
function Leaderboards({ state, level }: any) {
  const [scope, setScope] = useState<"daily" | "weekly" | "monthly" | "school" | "city" | "national">("weekly");
  const seed = ["Aarav", "Diya", "Vihaan", "Ananya", "Arjun", "Saanvi", "Ishaan", "Riya", "Kabir", "Myra"];
  const board = useMemo(() => {
    const offset = { daily: 50, weekly: 300, monthly: 1500, school: 800, city: 5000, national: 20000 }[scope];
    const rows = seed.map((name, i) => ({
      name, xp: offset * (10 - i) + Math.floor(Math.random() * 50),
      level: levelForXp(offset * (10 - i)),
    }));
    rows.push({ name: "You", xp: state.xp, level });
    rows.sort((a, b) => b.xp - a.xp);
    return rows.slice(0, 11);
  }, [scope, state.xp, level]);

  const youRank = board.findIndex((r) => r.name === "You") + 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {[
          { id: "daily", label: "Daily", icon: Clock },
          { id: "weekly", label: "Weekly", icon: TrendingUp },
          { id: "monthly", label: "Monthly", icon: Calendar },
          { id: "school", label: "School", icon: School },
          { id: "city", label: "City", icon: MapPin },
          { id: "national", label: "National", icon: Globe },
        ].map((s) => (
          <button key={s.id} onClick={() => setScope(s.id as any)}
            className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold border transition ${scope === s.id ? "bg-brand text-brand-foreground border-brand" : "bg-card border-border text-muted-foreground hover:border-brand/50"}`}>
            <s.icon className="size-4" /> {s.label}
            {(s.id === "city" || s.id === "national") && <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700">soon</span>}
          </button>
        ))}
      </div>

      <div className="bg-card border border-border rounded-3xl overflow-hidden">
        {board.map((row, i) => {
          const you = row.name === "You";
          const medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : null;
          return (
            <div key={i} className={`flex items-center gap-4 px-5 py-3.5 border-b border-border last:border-0 ${you ? "bg-brand-soft" : ""}`}>
              <div className="size-8 grid place-items-center font-bold text-sm">{medal || `#${i + 1}`}</div>
              <div className="size-10 rounded-full bg-gradient-to-br from-indigo-400 to-violet-500 grid place-items-center text-white font-bold">{row.name[0]}</div>
              <div className="flex-1">
                <div className={`font-semibold ${you ? "text-brand" : ""}`}>{row.name}</div>
                <div className="text-xs text-muted-foreground">Level {row.level}</div>
              </div>
              <div className="font-heading font-bold">{row.xp.toLocaleString()} XP</div>
            </div>
          );
        })}
      </div>

      <div className="bg-gradient-to-r from-brand-soft to-violet-100 dark:from-indigo-950/40 dark:to-violet-950/40 rounded-2xl p-4 flex items-center gap-3">
        <Trophy className="size-5 text-brand" />
        <div className="text-sm font-medium">You're ranked <span className="font-bold text-brand">#{youRank}</span> on the {scope} leaderboard.</div>
      </div>
    </div>
  );
}

// ---------- Profile ----------
function ProfileDashboard({ state, level }: any) {
  const totals = state.totals || {};
  const stats = [
    { label: "Total XP", value: state.xp.toLocaleString(), icon: Sparkles, color: "text-violet-600" },
    { label: "Current Level", value: level, icon: Crown, color: "text-amber-600" },
    { label: "Badges Earned", value: state.unlocked.length, icon: Trophy, color: "text-orange-600" },
    { label: "Current Streak", value: `${state.streak}d`, icon: Flame, color: "text-red-600" },
    { label: "Longest Streak", value: `${state.longestStreak}d`, icon: TrendingUp, color: "text-pink-600" },
    { label: "Certificates", value: totals.certificates || 0, icon: Award, color: "text-blue-600" },
    { label: "Study Hours", value: totals.hours || 0, icon: Clock, color: "text-emerald-600" },
    { label: "Quizzes Done", value: totals.quizzes || 0, icon: BookOpen, color: "text-cyan-600" },
    { label: "Notes Created", value: totals.notes || 0, icon: FileText, color: "text-indigo-600" },
    { label: "Flashcards Mastered", value: totals.flashcards || 0, icon: Layers, color: "text-fuchsia-600" },
    { label: "Mind Maps", value: totals.mindmaps || 0, icon: Network, color: "text-purple-600" },
    { label: "Infographics", value: totals.infographics || 0, icon: ImageIcon, color: "text-rose-600" },
  ];

  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {stats.map((s) => (
        <div key={s.label} className="bg-card border border-border rounded-2xl p-5 hover:border-brand/50 transition">
          <div className={`size-10 rounded-xl bg-muted grid place-items-center mb-3 ${s.color}`}><s.icon className="size-5" /></div>
          <div className="font-heading text-2xl font-extrabold">{s.value}</div>
          <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground mt-1">{s.label}</div>
        </div>
      ))}
    </div>
  );
}

// ---------- Unlock burst ----------
function UnlockBurst({ ach, onClose }: { ach: Achievement; onClose: () => void }) {
  const s = TIER_STYLES[ach.tier];
  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/60 backdrop-blur-sm animate-fade-in p-4" onClick={onClose}>
      <div className={`relative w-full max-w-sm rounded-3xl p-8 text-center bg-gradient-to-br ${s.bg} ring-4 ${s.ring} shadow-2xl animate-scale-in`}>
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl">
          {Array.from({ length: 30 }).map((_, i) => (
            <span key={i} className="absolute size-2 rounded-full"
              style={{
                left: `${(i * 31) % 100}%`, top: "-10px",
                background: ["#f59e0b", "#ec4899", "#8b5cf6", "#06b6d4", "#10b981"][i % 5],
                animation: `burst-fall ${1.5 + (i % 4) * 0.3}s cubic-bezier(.16,1,.3,1) ${i * 0.03}s both`,
              }} />
          ))}
        </div>
        <style>{`@keyframes burst-fall { 0% { transform: translateY(0) rotate(0); opacity: 0; } 15% { opacity: 1; } 100% { transform: translateY(420px) rotate(540deg); opacity: 0; } }`}</style>
        <div className="text-[10px] font-bold uppercase tracking-widest opacity-70 mb-2">Achievement unlocked</div>
        <div className="text-7xl mb-4 animate-bounce">{ach.icon}</div>
        <h3 className={`font-heading text-2xl font-extrabold ${s.text}`}>{ach.name}</h3>
        <p className="text-sm text-muted-foreground mt-2">{ach.desc}</p>
        <div className={`inline-block mt-4 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest ${s.text} bg-white/70`}>{ach.tier}</div>
      </div>
    </div>
  );
}
