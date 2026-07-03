import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import {
  Flame, Trophy, Award, Settings, LogOut, Bookmark, ChevronRight, Crown,
  Zap, Target, Sparkles, BarChart3, ShieldCheck, GraduationCap, Coins,
  Compass, BookOpen, Calendar, Rocket,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { AppShell } from "@/components/site/app-shell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { useLearningEngine } from "@/lib/learning-engine";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [{ title: "Your Student ID — Anusandhan" }] }),
  component: ProfilePage,
});

function xpForLevel(level: number) {
  return Math.max(0, (level - 1) ** 2 * 100);
}

function formatStudentId(uid: string | undefined, joinedAt: string | undefined) {
  const year = joinedAt ? new Date(joinedAt).getFullYear() : new Date().getFullYear();
  const tail = (uid ?? "000000").replace(/-/g, "").slice(-6).toUpperCase();
  return `ANU-${year}-${tail}`;
}

function formatDate(iso?: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, { month: "short", year: "numeric" });
}

function ProfilePage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const { stats, recommendations } = useLearningEngine();

  const { data: xp } = useQuery({
    queryKey: ["user-xp", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("user_xp").select("total_xp, level").eq("user_id", user!.id).maybeSingle();
      return data ?? { total_xp: 0, level: 1 };
    },
  });

  const { data: streak } = useQuery({
    queryKey: ["user-streak", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("user_streaks").select("current_streak, longest_streak").eq("user_id", user!.id).maybeSingle();
      return data ?? { current_streak: 0, longest_streak: 0 };
    },
  });

  const { data: attempts = [] } = useQuery({
    queryKey: ["my-attempts-count", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("quiz_attempts").select("correct_count, total_count").eq("user_id", user!.id);
      return data ?? [];
    },
  });

  const { data: profileRow } = useQuery({
    queryKey: ["profile-row", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("*").eq("id", user!.id).maybeSingle();
      return data;
    },
  });

  // Heatmap: last 84 days of learning_events
  const { data: heatmap = [] } = useQuery({
    queryKey: ["profile-heatmap", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const since = new Date(Date.now() - 84 * 86400_000).toISOString();
      const { data } = await supabase
        .from("learning_events")
        .select("occurred_at")
        .eq("user_id", user!.id)
        .gte("occurred_at", since);
      return data ?? [];
    },
  });

  const totalCorrect = attempts.reduce((a, x) => a + (x.correct_count ?? 0), 0);
  const totalQ = attempts.reduce((a, x) => a + (x.total_count ?? 0), 0);
  const accuracy = totalQ ? Math.round((totalCorrect / totalQ) * 100) : 0;

  const level = xp?.level ?? 1;
  const totalXp = xp?.total_xp ?? 0;
  const coins = Math.floor(totalXp / 10);
  const cur = xpForLevel(level);
  const next = xpForLevel(level + 1);
  const inLevel = totalXp - cur;
  const span = Math.max(1, next - cur);
  const pct = Math.min(100, Math.round((inLevel / span) * 100));

  const fullName = (profileRow?.full_name as string) || (user?.user_metadata?.full_name as string) || user?.email?.split("@")[0] || "Learner";
  const initial = fullName[0]?.toUpperCase() || "L";
  const avatarUrl = (profileRow?.avatar_url as string) || (user?.user_metadata?.avatar_url as string) || "";
  const learner = (profileRow?.learner_profile as Record<string, any> | null) ?? null;
  const track = learner?.exam || learner?.class || learner?.college || "Independent Learner";
  const memberSince = formatDate(user?.created_at);
  const studentId = formatStudentId(user?.id, user?.created_at);
  const readiness = Math.round(Number(stats?.exam_readiness ?? 0) * 100);
  const learningScore = Math.round(Number(stats?.ai_confidence_score ?? readiness / 100) * 100);
  const mastery = (stats?.subject_mastery as Record<string, number> | null) ?? {};
  const strong = (stats?.strong_topics as string[] | null) ?? [];
  const weak = (stats?.weak_topics as string[] | null) ?? [];

  const heatCells = useMemo(() => {
    const bucket = new Map<string, number>();
    for (const e of heatmap) {
      const d = new Date(e.occurred_at).toISOString().slice(0, 10);
      bucket.set(d, (bucket.get(d) ?? 0) + 1);
    }
    const cells: { date: string; count: number }[] = [];
    for (let i = 83; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400_000).toISOString().slice(0, 10);
      cells.push({ date: d, count: bucket.get(d) ?? 0 });
    }
    return cells;
  }, [heatmap]);

  const shareUrl = typeof window !== "undefined"
    ? `${window.location.origin}/u/${studentId}`
    : `https://anusandhan.app/u/${studentId}`;

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl lg:max-w-6xl space-y-5 lg:grid lg:grid-cols-12 lg:gap-6 lg:space-y-0">
        {/* ============ Student ID Card ============ */}
        <section className="lg:col-span-7 lg:row-span-2">
          <IdCard
            fullName={fullName}
            initial={initial}
            avatarUrl={avatarUrl}
            studentId={studentId}
            track={track}
            memberSince={memberSince}
            level={level}
            xp={totalXp}
            coins={coins}
            streak={streak?.current_streak ?? 0}
            rank={stats?.recommended_next_topic ? "Rising Scholar" : "Learner"}
            learningScore={learningScore}
            shareUrl={shareUrl}
            pct={pct}
            inLevel={inLevel}
            span={span}
          />
        </section>

        {/* ============ Stat trio ============ */}
        <section className="lg:col-span-5 grid grid-cols-3 gap-3">
          <StatPill icon={Flame} value={`${streak?.current_streak ?? 0}`} label="Day streak" tint="from-orange-500 to-rose-500" />
          <StatPill icon={Zap} value={`${totalXp.toLocaleString()}`} label="Total XP" tint="from-blue-500 to-violet-500" />
          <StatPill icon={Target} value={`${accuracy}%`} label="Accuracy" tint="from-emerald-500 to-teal-500" />
        </section>

        {/* ============ Exam Readiness ============ */}
        <section className="lg:col-span-5 relative overflow-hidden rounded-3xl border border-border bg-card p-5">
          <div className="absolute -top-16 -right-16 size-48 rounded-full bg-gradient-to-br from-indigo-500/20 to-violet-500/20 blur-2xl" />
          <div className="relative flex items-start justify-between gap-4">
            <div>
              <div className="text-[11px] uppercase tracking-widest text-muted-foreground font-bold">Exam readiness</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-heading text-4xl font-black tabular-nums">{readiness}</span>
                <span className="text-lg text-muted-foreground font-semibold">/ 100</span>
              </div>
              <p className="text-xs text-muted-foreground mt-2 max-w-xs">
                {recommendations?.mentor_advice ?? "Keep learning — Raman is watching your progress."}
              </p>
            </div>
            <div className="size-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-500 grid place-items-center text-white shadow-lg shrink-0">
              <Rocket className="size-7" />
            </div>
          </div>
          <div className="relative mt-4 h-2 rounded-full bg-muted overflow-hidden">
            <div className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all" style={{ width: `${readiness}%` }} />
          </div>
        </section>

        {/* ============ Learning Heatmap ============ */}
        <section className="lg:col-span-12 rounded-3xl border border-border bg-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="font-heading font-extrabold text-lg">Learning heatmap</div>
              <div className="text-xs text-muted-foreground">Last 12 weeks · {heatmap.length} events</div>
            </div>
            <Link to="/analytics" className="text-xs font-semibold text-brand hover:underline flex items-center gap-1">
              Full analytics <ChevronRight className="size-3" />
            </Link>
          </div>
          <div className="grid grid-flow-col grid-rows-7 gap-1.5 overflow-x-auto pb-1">
            {heatCells.map((c) => (
              <div
                key={c.date}
                title={`${c.date} · ${c.count} events`}
                className={`size-3.5 rounded-[4px] ${heatColor(c.count)}`}
              />
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2 text-[10px] text-muted-foreground">
            <span>Less</span>
            {[0, 1, 3, 6, 10].map((n) => (
              <div key={n} className={`size-3 rounded-[3px] ${heatColor(n)}`} />
            ))}
            <span>More</span>
          </div>
        </section>

        {/* ============ Subjects Mastered ============ */}
        <section className="lg:col-span-7 rounded-3xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 mb-4">
            <GraduationCap className="size-5 text-brand" />
            <div className="font-heading font-extrabold text-lg">Subjects mastered</div>
          </div>
          {Object.keys(mastery).length === 0 ? (
            <p className="text-sm text-muted-foreground">Complete quizzes and notes so Raman can track your mastery.</p>
          ) : (
            <div className="space-y-3">
              {Object.entries(mastery).slice(0, 6).map(([subject, score]) => {
                const p = Math.round(Number(score) * 100);
                return (
                  <div key={subject}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-semibold capitalize">{subject}</span>
                      <span className="tabular-nums text-muted-foreground">{p}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-emerald-400 to-teal-500" style={{ width: `${p}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {(strong.length > 0 || weak.length > 0) && (
            <div className="mt-5 grid grid-cols-2 gap-3">
              <TopicPile title="Strengths" tint="emerald" topics={strong.slice(0, 4)} />
              <TopicPile title="Focus next" tint="rose" topics={weak.slice(0, 4)} />
            </div>
          )}
        </section>

        {/* ============ AI Recommendations ============ */}
        <section className="lg:col-span-5 rounded-3xl border border-border bg-gradient-to-br from-violet-500/10 via-indigo-500/10 to-blue-500/10 p-5">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="size-5 text-brand" />
            <div className="font-heading font-extrabold text-lg">Raman recommends</div>
          </div>
          <div className="space-y-2">
            {recommendations?.recommended_topic && (
              <RecoRow icon={Compass} label={`Study: ${recommendations.recommended_topic}`} to="/ai/nova" />
            )}
            {recommendations?.recommended_flashcards?.count ? (
              <RecoRow
                icon={BookOpen}
                label={`Review ${recommendations.recommended_flashcards.count} flashcards`}
                to="/ai/flashcards-studio"
              />
            ) : null}
            {recommendations?.recommended_quiz?.difficulty && (
              <RecoRow
                icon={Target}
                label={`Practice quiz (${recommendations.recommended_quiz.difficulty})`}
                to="/ai/quiz-studio"
              />
            )}
            <RecoRow icon={Calendar} label="Plan today's session" to="/ai/study-planner" />
          </div>
        </section>

        {/* ============ Section links ============ */}
        <section className="lg:col-span-7 rounded-3xl border border-border bg-card overflow-hidden">
          <SectionHeader label="Your learning" />
          <Row to="/analytics" icon={BarChart3} label="Statistics" />
          <Row to="/certificates" icon={Trophy} label="Certificates" />
          <Row to="/achievements" icon={Award} label="Achievements" />
          <Row to="/bookmarks" icon={Bookmark} label="Bookmarks" />
          <Row to="/leaderboard" icon={Sparkles} label="Leaderboard" last />
        </section>

        {/* ============ Premium ============ */}
        <section className="lg:col-span-5 relative overflow-hidden rounded-3xl border border-amber-300/40 bg-gradient-to-br from-amber-50 via-orange-50 to-rose-50 dark:from-amber-950/40 dark:via-orange-950/40 dark:to-rose-950/40 p-5">
          <div className="absolute -top-8 -right-8 size-32 rounded-full bg-amber-400/30 blur-2xl" />
          <div className="relative flex items-center gap-4">
            <div className="size-12 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white grid place-items-center shadow-lg shrink-0">
              <Crown className="size-6" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-heading font-extrabold text-lg">Go Premium</div>
              <p className="text-xs text-muted-foreground">Unlimited AI, advanced analytics, exclusive ID card themes.</p>
            </div>
          </div>
          <button className="mt-4 w-full h-11 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-bold text-sm shadow-md active:scale-[0.98] transition">
            Upgrade now
          </button>
        </section>

        <section className="lg:col-span-12 rounded-3xl border border-border bg-card overflow-hidden">
          <SectionHeader label="App" />
          <Row to="/profile" icon={Settings} label="Settings" last />
        </section>

        <div className="lg:col-span-12">
          <button
            onClick={async () => { await signOut(); navigate({ to: "/" }); }}
            className="w-full h-12 rounded-2xl border border-destructive/30 bg-destructive/5 text-destructive font-semibold flex items-center justify-center gap-2 active:scale-[0.99] transition"
          >
            <LogOut className="size-4" /> Log out
          </button>
          <p className="text-center text-[11px] text-muted-foreground pt-3 pb-2">Anusandhan · Student ID v1.0</p>
        </div>
      </div>
    </AppShell>
  );
}

function heatColor(n: number) {
  if (n <= 0) return "bg-muted/60";
  if (n < 2) return "bg-indigo-500/25";
  if (n < 5) return "bg-indigo-500/50";
  if (n < 9) return "bg-indigo-500/75";
  return "bg-indigo-500";
}

function IdCard(props: {
  fullName: string; initial: string; avatarUrl: string;
  studentId: string; track: string; memberSince: string;
  level: number; xp: number; coins: number; streak: number;
  rank: string; learningScore: number; shareUrl: string;
  pct: number; inLevel: number; span: number;
}) {
  return (
    <div className="relative group">
      {/* glow */}
      <div className="absolute -inset-1 rounded-[2rem] bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 opacity-40 blur-2xl group-hover:opacity-60 transition-opacity" />
      <article
        className="relative overflow-hidden rounded-[1.75rem] p-6 text-white shadow-2xl border border-white/20 backdrop-blur-xl transition-transform duration-500 hover:-rotate-[0.4deg]"
        style={{
          background:
            "linear-gradient(135deg, oklch(0.42 0.19 275) 0%, oklch(0.5 0.22 268) 45%, oklch(0.38 0.24 300) 100%)",
        }}
      >
        {/* decorative blobs */}
        <div className="absolute -top-16 -right-10 size-56 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-20 -left-16 size-64 rounded-full bg-fuchsia-300/20 blur-3xl" />
        {/* chip pattern */}
        <div className="absolute inset-0 opacity-[0.06] pointer-events-none"
          style={{ backgroundImage: "radial-gradient(white 1px, transparent 1px)", backgroundSize: "18px 18px" }} />

        {/* Header row */}
        <header className="relative flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="size-8 rounded-xl bg-white/15 backdrop-blur grid place-items-center border border-white/25 font-heading font-black">
              अ
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-[0.2em] opacity-80 font-bold">Anusandhan</div>
              <div className="text-[11px] font-semibold opacity-95">Digital Student Identity</div>
            </div>
          </div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 border border-white/25 text-[10px] font-bold backdrop-blur">
            <ShieldCheck className="size-3" /> Verified
          </div>
        </header>

        {/* Main body */}
        <div className="relative mt-6 flex gap-5">
          <div className="shrink-0">
            <div className="relative">
              <div className="absolute -inset-1 rounded-[1.5rem] bg-gradient-to-br from-white/60 to-white/10 blur" />
              <div className="relative size-24 rounded-3xl overflow-hidden bg-white/20 backdrop-blur border border-white/40 grid place-items-center text-4xl font-black">
                {props.avatarUrl ? (
                  <img src={props.avatarUrl} alt={props.fullName} className="w-full h-full object-cover" />
                ) : (
                  props.initial
                )}
              </div>
            </div>
            <div className="mt-3 text-center">
              <div className="text-[9px] uppercase tracking-widest opacity-75">Rank</div>
              <div className="text-xs font-bold">{props.rank}</div>
            </div>
          </div>

          <div className="flex-1 min-w-0">
            <h2 className="font-heading text-2xl font-black leading-tight truncate">{props.fullName}</h2>
            <p className="text-xs opacity-80 truncate">{props.track}</p>

            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px]">
              <IdField label="Student ID" value={props.studentId} mono />
              <IdField label="Member" value={props.memberSince} />
              <IdField label="Level" value={`Lv ${props.level}`} />
              <IdField label="Score" value={`${props.learningScore}`} />
              <IdField label="Mentor" value="Raman" />
              <IdField label="Streak" value={`${props.streak} 🔥`} />
            </div>

            {/* Level progress */}
            <div className="mt-3">
              <div className="flex justify-between text-[10px] opacity-85 mb-1">
                <span className="font-semibold">Level {props.level} progress</span>
                <span className="tabular-nums">{props.inLevel}/{props.span} XP</span>
              </div>
              <div className="h-2 rounded-full bg-white/20 overflow-hidden">
                <div className="h-full bg-white rounded-full" style={{ width: `${props.pct}%` }} />
              </div>
            </div>
          </div>
        </div>

        {/* Footer strip */}
        <footer className="relative mt-5 pt-4 border-t border-white/15 flex items-end justify-between gap-4">
          <div className="flex gap-4">
            <FootStat icon={Zap} label="XP" value={props.xp.toLocaleString()} />
            <FootStat icon={Coins} label="Coins" value={props.coins.toLocaleString()} />
            <FootStat icon={Flame} label="Streak" value={`${props.streak}d`} />
          </div>
          <div className="rounded-xl bg-white p-2 shadow-lg">
            <QRCodeSVG value={props.shareUrl} size={64} level="M" bgColor="#ffffff" fgColor="#1e1b4b" />
          </div>
        </footer>
      </article>
    </div>
  );
}

function IdField({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="text-[9px] uppercase tracking-widest opacity-70 font-semibold">{label}</div>
      <div className={`text-[12px] font-bold truncate ${mono ? "font-mono tracking-tight" : ""}`}>{value}</div>
    </div>
  );
}

function FootStat({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className="size-8 rounded-lg bg-white/15 grid place-items-center border border-white/20">
        <Icon className="size-4" />
      </div>
      <div>
        <div className="text-[9px] uppercase tracking-widest opacity-70 font-semibold">{label}</div>
        <div className="text-xs font-black tabular-nums">{value}</div>
      </div>
    </div>
  );
}

function StatPill({ icon: Icon, value, label, tint }: { icon: any; value: string; label: string; tint: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-3 flex flex-col items-center text-center">
      <div className={`size-9 rounded-xl bg-gradient-to-br ${tint} text-white grid place-items-center mb-1.5 shadow-sm`}>
        <Icon className="size-[18px]" />
      </div>
      <div className="font-heading text-lg font-extrabold leading-none tabular-nums">{value}</div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground mt-1 font-semibold">{label}</div>
    </div>
  );
}

function TopicPile({ title, topics, tint }: { title: string; topics: string[]; tint: "emerald" | "rose" }) {
  const chip = tint === "emerald"
    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
    : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20";
  return (
    <div>
      <div className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-2">{title}</div>
      <div className="flex flex-wrap gap-1.5">
        {topics.length === 0 && <span className="text-xs text-muted-foreground">—</span>}
        {topics.map((t) => (
          <span key={t} className={`text-[11px] px-2 py-1 rounded-full border font-semibold ${chip}`}>{t}</span>
        ))}
      </div>
    </div>
  );
}

function RecoRow({ icon: Icon, label, to }: { icon: any; label: string; to: string }) {
  return (
    <Link to={to} className="flex items-center gap-3 px-3 py-2.5 rounded-2xl bg-card/60 hover:bg-card border border-transparent hover:border-border transition group">
      <div className="size-8 rounded-lg bg-brand/10 text-brand grid place-items-center">
        <Icon className="size-4" />
      </div>
      <span className="flex-1 text-sm font-semibold truncate">{label}</span>
      <ChevronRight className="size-4 text-muted-foreground group-hover:text-foreground transition" />
    </Link>
  );
}

function SectionHeader({ label }: { label: string }) {
  return (
    <div className="px-5 pt-4 pb-2 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
      {label}
    </div>
  );
}

function Row({ to, icon: Icon, label, last }: { to: string; icon: any; label: string; last?: boolean }) {
  return (
    <Link
      to={to}
      className={`flex items-center gap-3 px-5 py-3.5 hover:bg-muted/60 active:bg-muted/60 transition ${last ? "" : "border-b border-border/60"}`}
    >
      <div className="size-9 rounded-xl bg-muted grid place-items-center">
        <Icon className="size-[18px] text-foreground/80" />
      </div>
      <span className="flex-1 font-medium text-[15px]">{label}</span>
      <ChevronRight className="size-4 text-muted-foreground" />
    </Link>
  );
}
