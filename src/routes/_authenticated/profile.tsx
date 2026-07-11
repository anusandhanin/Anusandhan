import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import {
  Flame, Trophy, Award, Settings, LogOut, Bookmark, ChevronRight, Crown,
  Zap, Target, Sparkles, BarChart3, ShieldCheck, GraduationCap,
  Compass, BookOpen, Calendar, Rocket, Camera, BadgeCheck,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { AppShell } from "@/components/site/app-shell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { useLearningEngine } from "@/lib/learning-engine";
import { AvatarUploader } from "@/components/profile/avatar-uploader";
import { MyExamsSection } from "@/components/profile/my-exams-section";
import { ActivityCenter } from "@/components/profile/activity-center";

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

function formatDate(iso?: string | Date) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, { month: "short", year: "numeric" });
}

function formatCardNumber(uid: string | undefined) {
  const clean = (uid ?? "0000000000000000").replace(/-/g, "").toUpperCase();
  const g = (clean + "0000000000000000").slice(0, 16);
  return `${g.slice(0, 4)} ${g.slice(4, 8)} ${g.slice(8, 12)} ${g.slice(12, 16)}`;
}

function ProfilePage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [uploadOpen, setUploadOpen] = useState(false);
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
  const issueDate = user?.created_at ? new Date(user.created_at) : new Date();
  const expiryDate = new Date(issueDate.getTime());
  expiryDate.setFullYear(expiryDate.getFullYear() + 4);
  const cardNumber = formatCardNumber(user?.id);
  const studentId = formatStudentId(user?.id, user?.created_at);
  const readiness = Math.round(Number(stats?.exam_readiness ?? 0) * 100);
  const mastery = (stats?.subject_mastery as Record<string, number> | null) ?? {};
  const strong = (stats?.strong_topics as string[] | null) ?? [];
  const weak = (stats?.weak_topics as string[] | null) ?? [];
  const rank = level >= 20 ? "Elite Scholar" : level >= 10 ? "Rising Scholar" : level >= 5 ? "Dedicated Learner" : "New Learner";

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
      {/* Ambient background wash */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-[520px] -z-10 opacity-60"
        style={{
          background:
            "radial-gradient(60% 50% at 50% 0%, oklch(0.28 0.03 240 / 0.22) 0%, transparent 70%)",
        }}
      />

      <div className="mx-auto max-w-md sm:max-w-lg lg:max-w-2xl space-y-6 pb-8">
        {/* ============ HERO: Student ID Card ============ */}
        <IdCard
          fullName={fullName}
          initial={initial}
          avatarUrl={avatarUrl}
          studentId={studentId}
          track={track}
          memberSince={memberSince}
          issueDate={formatDate(issueDate)}
          expiryDate={formatDate(expiryDate)}
          cardNumber={cardNumber}
          level={level}
          rank={rank}
          streak={streak?.current_streak ?? 0}
          shareUrl={shareUrl}
          pct={pct}
          inLevel={inLevel}
          span={span}
          onEditAvatar={() => setUploadOpen(true)}
        />

        {user && (
          <AvatarUploader
            open={uploadOpen}
            onOpenChange={setUploadOpen}
            userId={user.id}
            onSaved={() => qc.invalidateQueries({ queryKey: ["profile-row", user.id] })}
          />
        )}


        {/* ============ Quick stats (below card, secondary) ============ */}
        <section className="grid grid-cols-3 gap-3">
          <StatPill icon={Flame} value={`${streak?.current_streak ?? 0}`} label="Streak" />
          <StatPill icon={Zap} value={`${totalXp.toLocaleString()}`} label="Total XP" />
          <StatPill icon={Target} value={`${accuracy}%`} label="Accuracy" tone="success" />
        </section>

        {/* ============ Quick Actions (Overview command center) ============ */}
        <section className="rounded-3xl border border-border bg-card p-4">
          <div className="text-[11px] uppercase tracking-widest text-muted-foreground font-bold mb-3 px-1">Quick actions</div>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {[
              { to: "/profile", icon: Camera, label: "Edit" },
              { to: "/certificates", icon: Trophy, label: "Certificates" },
              { to: "/community", icon: GraduationCap, label: "Community" },
              { to: "/referrals", icon: Award, label: "Invite" },
              { to: "/profile", icon: Crown, label: "Premium" },
              { to: "/profile", icon: Settings, label: "Settings" },
              { to: "/profile", icon: Compass, label: "Support" },
              { to: "/analytics", icon: BarChart3, label: "Stats" },
            ].map((a) => (
              <Link key={a.label} to={a.to} className="flex flex-col items-center gap-1.5 rounded-2xl border border-border bg-background/60 p-3 hover:bg-muted/60 transition text-center">
                <a.icon className="size-4 text-muted-foreground" />
                <span className="text-[11px] font-semibold truncate w-full">{a.label}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* ============ Activity Center (unified timeline) ============ */}
        <ActivityCenter />




        {/* ============ Academic micro-details ============ */}
        <section className="rounded-3xl border border-border bg-card px-5 py-4 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <MicroDetail label="Session" value={`${new Date().getFullYear()}–${(new Date().getFullYear() + 1).toString().slice(2)}`} />
          <MicroDetail label="Track" value={String(track)} />
          <MicroDetail label="Status" value={(streak?.current_streak ?? 0) >= 3 ? "Active Student" : "Enrolled"} />
          <MicroDetail label="Institution" value="Anusandhan" />
        </section>

        {/* ============ My Exams (primary / secondary / history) ============ */}
        <MyExamsSection />

        {/* ============ Exam Readiness ============ */}
        <section className="rounded-3xl border border-border bg-card p-5">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
            <div className="min-w-0">
              <div className="text-[11px] uppercase tracking-widest text-muted-foreground font-bold">Exam readiness</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-heading text-4xl font-black tabular-nums">{readiness}</span>
                <span className="text-lg text-muted-foreground font-semibold">/ 100</span>
              </div>
              <p className="text-xs text-muted-foreground mt-2 line-clamp-2">
                {recommendations?.mentor_advice ?? "Keep learning — Raman is tracking your progress."}
              </p>
            </div>
            <div className="size-14 shrink-0 rounded-2xl bg-slate-900 dark:bg-slate-100 grid place-items-center text-white dark:text-slate-900 shadow-md">
              <Rocket className="size-6" />
            </div>
          </div>
          <div className="relative mt-4 h-2 rounded-full bg-muted overflow-hidden">
            <div className="h-full bg-slate-900 dark:bg-slate-100 transition-all" style={{ width: `${readiness}%` }} />
          </div>
        </section>

        {/* ============ Learning Heatmap ============ */}
        <section className="rounded-3xl border border-border bg-card p-5">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 mb-4">
            <div className="min-w-0">
              <div className="font-heading font-extrabold text-lg">Learning heatmap</div>
              <div className="text-xs text-muted-foreground">Last 12 weeks · {heatmap.length} events</div>
            </div>
            <Link to="/analytics" className="text-xs font-semibold text-brand hover:underline flex items-center gap-1 shrink-0">
              Analytics <ChevronRight className="size-3" />
            </Link>
          </div>
          <div className="grid grid-flow-col grid-rows-7 gap-1.5 overflow-x-auto pb-1">
            {heatCells.map((c) => (
              <div key={c.date} title={`${c.date} · ${c.count} events`} className={`size-3.5 rounded-[4px] ${heatColor(c.count)}`} />
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2 text-[10px] text-muted-foreground">
            <span>Less</span>
            {[0, 1, 3, 6, 10].map((n) => (<div key={n} className={`size-3 rounded-[3px] ${heatColor(n)}`} />))}
            <span>More</span>
          </div>
        </section>

        {/* ============ Subjects Mastered ============ */}
        <section className="rounded-3xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 mb-4">
            <GraduationCap className="size-5 text-brand shrink-0" />
            <div className="font-heading font-extrabold text-lg truncate">Subjects mastered</div>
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
                      <span className="font-semibold capitalize truncate">{subject}</span>
                      <span className="tabular-nums text-muted-foreground shrink-0">{p}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div className="h-full bg-emerald-600" style={{ width: `${p}%` }} />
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

        {/* ============ Mentor's Note ============ */}
        <section className="rounded-3xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="size-5 text-muted-foreground shrink-0" />
            <div className="font-heading font-extrabold text-lg truncate">Mentor's note</div>
          </div>
          <div className="space-y-2">
            {recommendations?.recommended_topic && (
              <RecoRow icon={Compass} label={`Study: ${recommendations.recommended_topic}`} to="/ai/nova" />
            )}
            {recommendations?.recommended_flashcards?.count ? (
              <RecoRow icon={BookOpen} label={`Review ${recommendations.recommended_flashcards.count} flashcards`} to="/ai/flashcards-studio" />
            ) : null}
            {recommendations?.recommended_quiz?.difficulty && (
              <RecoRow icon={Target} label={`Practice quiz (${recommendations.recommended_quiz.difficulty})`} to="/ai/quiz-studio" />
            )}
            <RecoRow icon={Calendar} label="Plan today's session" to="/ai/study-planner" />
          </div>
        </section>

        {/* ============ Academic Record ============ */}
        <section className="rounded-3xl border border-border bg-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 min-w-0">
              <GraduationCap className="size-5 text-muted-foreground shrink-0" />
              <div className="font-heading font-extrabold text-lg truncate">Academic record</div>
            </div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold shrink-0">Transcript</div>
          </div>
          {Object.keys(mastery).length === 0 ? (
            <p className="text-sm text-muted-foreground">Your transcript will appear here once you complete quizzes and notes.</p>
          ) : (
            <div className="divide-y divide-border -mx-1">
              <div className="px-1 pb-2 grid grid-cols-[minmax(0,1fr)_auto_auto_auto] gap-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">
                <span>Subject</span>
                <span className="tabular-nums text-right w-14">Mastery</span>
                <span className="text-right w-10">Grade</span>
                <span className="text-right w-20">Status</span>
              </div>
              {Object.entries(mastery).slice(0, 8).map(([subject, score]) => {
                const p = Math.round(Number(score) * 100);
                const grade = p >= 90 ? "A+" : p >= 80 ? "A" : p >= 70 ? "A-" : p >= 60 ? "B+" : p >= 50 ? "B" : p >= 40 ? "C" : "Needs Practice";
                const status = p >= 80 ? "Excellent" : p >= 60 ? "On Track" : p >= 40 ? "Review" : "Needs Practice";
                return (
                  <div key={subject} className="px-1 py-2.5 grid grid-cols-[minmax(0,1fr)_auto_auto_auto] gap-3 items-center">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold capitalize truncate">{subject}</div>
                      <div className="mt-1 h-1 rounded-full bg-muted overflow-hidden">
                        <div className="h-full bg-slate-800 dark:bg-slate-200" style={{ width: `${p}%` }} />
                      </div>
                    </div>
                    <span className="text-sm tabular-nums text-muted-foreground text-right w-14">{p}%</span>
                    <span className="text-sm font-heading font-black tabular-nums text-right w-10">{grade}</span>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground text-right w-20 truncate">{status}</span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* ============ Learning Journey ============ */}
        <section className="rounded-3xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Compass className="size-5 text-muted-foreground shrink-0" />
            <div className="font-heading font-extrabold text-lg truncate">Learning journey</div>
          </div>
          <ol className="relative ml-2 border-l border-border space-y-4">
            {[
              { label: "Joined Anusandhan", date: memberSince, done: true },
              { label: "First lesson completed", date: heatmap.length > 0 ? "Achieved" : "Pending", done: heatmap.length > 0 },
              { label: `Reached Level ${Math.max(1, level)}`, date: level >= 1 ? `Level ${level}` : "Pending", done: level >= 1 },
              { label: "Study streak of 7 days", date: (streak?.longest_streak ?? 0) >= 7 ? "Achieved" : "Pending", done: (streak?.longest_streak ?? 0) >= 7 },
              { label: "100 concepts learned", date: (totalXp >= 1000) ? "Achieved" : "In progress", done: totalXp >= 1000 },
              { label: "Advanced learning unlocked", date: level >= 10 ? "Achieved" : "Locked", done: level >= 10 },
            ].map((it) => (
              <li key={it.label} className="pl-4 relative">
                <span className={`absolute -left-[7px] top-1.5 size-3 rounded-full border-2 ${it.done ? "bg-slate-900 border-slate-900 dark:bg-slate-100 dark:border-slate-100" : "bg-background border-border"}`} />
                <div className="text-sm font-semibold truncate">{it.label}</div>
                <div className="text-xs text-muted-foreground">{it.date}</div>
              </li>
            ))}
          </ol>
        </section>

        {/* ============ Report Card ============ */}
        <section className="rounded-3xl border border-border bg-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 min-w-0">
              <BarChart3 className="size-5 text-muted-foreground shrink-0" />
              <div className="font-heading font-extrabold text-lg truncate">Report card</div>
            </div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold shrink-0">This month</div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <ReportRow label="Attendance" value={`${Math.min(100, Math.round((heatmap.length / 30) * 100))}%`} />
            <ReportRow label="Practice accuracy" value={`${accuracy}%`} />
            <ReportRow label="Revision score" value={`${Math.min(100, Math.round(readiness * 0.9))}%`} />
            <ReportRow label="Consistency" value={`${Math.min(100, Math.round(((streak?.current_streak ?? 0) / 30) * 100))}%`} />
            <ReportRow label="Best streak" value={`${streak?.longest_streak ?? 0} d`} />
            <ReportRow label="Overall" value={`${readiness}/100`} strong />
          </div>
        </section>

        {/* ============ Certificates ============ */}
        <section className="rounded-3xl border border-border bg-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 min-w-0">
              <Trophy className="size-5 text-muted-foreground shrink-0" />
              <div className="font-heading font-extrabold text-lg truncate">Certificates</div>
            </div>
            <Link to="/certificates" className="text-xs font-semibold text-muted-foreground hover:text-foreground flex items-center gap-1 shrink-0">
              View all <ChevronRight className="size-3" />
            </Link>
          </div>
          <div className="rounded-2xl border border-dashed border-border p-6 text-center">
            <BadgeCheck className="size-8 mx-auto text-muted-foreground mb-2" />
            <div className="text-sm font-semibold">No certificates yet</div>
            <p className="text-xs text-muted-foreground mt-1">Complete a course, mock series, or milestone to earn a verifiable academic certificate.</p>
          </div>
        </section>

        {/* ============ Section links ============ */}
        <section className="rounded-3xl border border-border bg-card overflow-hidden">
          <SectionHeader label="Learning analytics" />
          <Row to="/analytics" icon={BarChart3} label="Statistics" />
          <Row to="/certificates" icon={Trophy} label="Certificates" />
          <Row to="/achievements" icon={Award} label="Achievements" />
          <Row to="/bookmarks" icon={Bookmark} label="Bookmarks" />
          <Row to="/leaderboard" icon={Sparkles} label="Leaderboard" last />
        </section>

        {/* ============ Premium ============ */}
        <section className="rounded-3xl border border-border bg-card p-5">
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
            <div className="size-12 shrink-0 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 grid place-items-center">
              <Crown className="size-6" />
            </div>
            <div className="min-w-0">
              <div className="font-heading font-extrabold text-lg truncate">Go Premium</div>
              <p className="text-xs text-muted-foreground line-clamp-2">Unlimited AI, advanced analytics, exclusive ID card themes.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              import("sonner").then(({ toast }) =>
                toast.success("You're on the Premium waitlist — we'll email you when it opens."),
              );
            }}
            className="mt-4 w-full h-11 rounded-2xl bg-foreground text-background font-bold text-sm hover:opacity-90 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Join Premium waitlist
          </button>
        </section>

        {/* ============ Invite Friends ============ */}
        <section className="rounded-3xl border border-border bg-card overflow-hidden">
          <SectionHeader label="Invite Friends" />
          <Row to="/referrals" icon={Award} label="Referral Dashboard" />
          <Row to="/referrals" icon={Sparkles} label="Rewards & Ambassador Progress" last />
        </section>

        {/* ============ Community ============ */}
        <section className="rounded-3xl border border-border bg-card overflow-hidden">
          <SectionHeader label="Community" />
          <Row to="/community" icon={Trophy} label="My Communities" />
          <Row to="/community/ambassadors" icon={Crown} label="Ambassador Program" />
          <Row to="/community/leaderboards" icon={BarChart3} label="Community Rankings" />
          <Row to="/community" icon={GraduationCap} label="Seasonal Campaigns" last />
        </section>

        <section className="rounded-3xl border border-border bg-card overflow-hidden">
          <SectionHeader label="App" />
          <Row to="/profile" icon={Settings} label="Settings" />
          <Row to="/profile" icon={Compass} label="Help & Support" last />
        </section>


        <div>
          <button
            onClick={async () => { await signOut(); navigate({ to: "/" }); }}
            className="w-full h-12 rounded-2xl border border-destructive/30 bg-destructive/5 text-destructive font-semibold flex items-center justify-center gap-2 active:scale-[0.99] transition"
          >
            <LogOut className="size-4" /> Log out
          </button>
          <p className="text-center text-[11px] text-muted-foreground pt-3">Anusandhan · Student ID v1.0</p>
        </div>
      </div>
    </AppShell>
  );
}

function heatColor(n: number) {
  if (n <= 0) return "bg-muted/60";
  if (n < 2) return "bg-slate-500/25";
  if (n < 5) return "bg-slate-600/50";
  if (n < 9) return "bg-slate-700/75";
  return "bg-slate-900 dark:bg-slate-100";
}

function IdCard(props: {
  fullName: string; initial: string; avatarUrl: string;
  studentId: string; track: string; memberSince: string;
  issueDate: string; expiryDate: string; cardNumber: string;
  level: number; rank: string; streak: number;
  shareUrl: string; pct: number; inLevel: number; span: number;
  onEditAvatar?: () => void;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    el.style.transform = `perspective(1000px) rotateX(${(-y * 6).toFixed(2)}deg) rotateY(${(x * 8).toFixed(2)}deg)`;
  };
  const onLeave = () => {
    const el = cardRef.current;
    if (!el) return;
    el.style.transform = "perspective(1000px) rotateX(0deg) rotateY(0deg)";
  };

  return (
    <div className="relative pt-2 pb-4 [perspective:1200px] animate-fade-in" onMouseMove={onMove} onMouseLeave={onLeave}>
      {/* soft glow */}
      <div className="absolute inset-x-6 top-4 bottom-2 rounded-[2rem] bg-slate-900/30 opacity-40 blur-3xl -z-0" />

      <div className="id-card-float will-change-transform">
        <article
          ref={cardRef}
          className="id-card-shine relative overflow-hidden rounded-[1.75rem] p-5 sm:p-7 text-white transition-transform duration-300 ease-out will-change-transform"
          style={{
            background:
              "linear-gradient(135deg, oklch(0.22 0.03 250) 0%, oklch(0.28 0.04 245) 45%, oklch(0.20 0.03 255) 100%)",
            border: "1px solid rgba(255,255,255,0.16)",
            boxShadow:
              "0 30px 80px -20px rgba(15,23,42,0.55), inset 0 1px 0 rgba(255,255,255,0.22), inset 0 0 0 1px rgba(255,255,255,0.05)",
          }}
        >
          {/* Metallic top edge highlight */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/60 to-transparent" />
          {/* Metallic bottom edge */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
          {/* Decorative wash */}
          <div className="pointer-events-none absolute -top-20 -right-14 size-64 rounded-full bg-white/[0.04] blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-20 size-72 rounded-full bg-white/[0.04] blur-3xl" />
          {/* Micro-dot pattern */}
          <div className="pointer-events-none absolute inset-0 opacity-[0.05]"
            style={{ backgroundImage: "radial-gradient(white 1px, transparent 1px)", backgroundSize: "18px 18px" }} />
          {/* Guilloché */}
          <div className="pointer-events-none absolute inset-0 opacity-[0.06] mix-blend-overlay"
            style={{
              backgroundImage:
                "repeating-linear-gradient(45deg, rgba(255,255,255,0.5) 0 1px, transparent 1px 6px), repeating-linear-gradient(-45deg, rgba(255,255,255,0.3) 0 1px, transparent 1px 8px)",
            }} />

          {/* Header */}
          <header className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="size-9 shrink-0 rounded-xl bg-white/15 border border-white/25 grid place-items-center font-heading font-black text-lg backdrop-blur">
                अ
              </div>
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-[0.2em] opacity-80 font-bold">Anusandhan</div>
                <div className="text-[11px] font-semibold opacity-95 truncate">Verified Student Identity</div>
              </div>
            </div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 border border-white/25 text-[10px] font-bold backdrop-blur shrink-0">
              <ShieldCheck className="size-3" /> Verified
            </div>
          </header>

          {/* Identity block — larger avatar */}
          <div className="relative mt-6 sm:mt-7 grid grid-cols-[auto_minmax(0,1fr)] gap-5 sm:gap-6 items-center">
            <div className="relative shrink-0">
              <div className="absolute -inset-1.5 rounded-[1.75rem] bg-gradient-to-br from-white/70 to-white/10 blur-md" />
              <button
                type="button"
                onClick={props.onEditAvatar}
                aria-label="Change profile photo"
                className="group relative size-32 sm:size-36 rounded-[1.5rem] overflow-hidden bg-white/20 backdrop-blur border-2 border-white/60 grid place-items-center text-5xl sm:text-6xl font-black shadow-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80 transition-transform active:scale-[0.98]"
              >
                {props.avatarUrl ? (
                  <img src={props.avatarUrl} alt={props.fullName} className="w-full h-full object-cover" />
                ) : (
                  <span>{props.initial}</span>
                )}
                <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition grid place-items-center gap-1">
                  <Camera className="size-6 text-white" />
                  <span className="text-[10px] font-bold uppercase tracking-widest text-white">Edit</span>
                </span>
              </button>
              <div className="pointer-events-none absolute -bottom-1 -right-1 size-8 rounded-full border-2 border-white/70 grid place-items-center shadow-lg"
                style={{
                  background:
                    "conic-gradient(from 0deg, #f0abfc, #a5b4fc, #67e8f9, #fde68a, #fca5a5, #f0abfc)",
                }}>
                <ShieldCheck className="size-4 text-white drop-shadow" />
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-widest opacity-70 font-semibold">Student</div>
              <h2 className="font-heading text-2xl sm:text-3xl font-black leading-tight truncate">{props.fullName}</h2>
              <p className="text-xs sm:text-sm opacity-85 truncate mt-0.5">{props.track}</p>
              <div className="mt-2 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/15 border border-white/20 text-[10px] font-bold">
                <Sparkles className="size-3" /> {props.rank}
              </div>
            </div>
          </div>

          {/* NFC-inspired chip */}
          <div className="relative mt-6 flex items-center gap-3">
            <div className="relative size-10 rounded-lg shrink-0 overflow-hidden"
              style={{
                background:
                  "linear-gradient(135deg, #f5d78e 0%, #e5b661 40%, #b8863a 100%)",
                boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.4), 0 2px 6px rgba(0,0,0,0.25)",
              }}>
              <div className="absolute inset-1 rounded-[3px]"
                style={{
                  background:
                    "repeating-linear-gradient(0deg, rgba(0,0,0,0.25) 0 1px, transparent 1px 3px), repeating-linear-gradient(90deg, rgba(0,0,0,0.15) 0 1px, transparent 1px 4px)",
                }} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[9px] uppercase tracking-widest opacity-70 font-semibold">Card number</div>
              <div className="font-mono text-[13px] sm:text-sm font-bold tracking-[0.15em] truncate">{props.cardNumber}</div>
            </div>
          </div>

          {/* Field grid — clean 3-column */}
          <div className="relative mt-5 grid grid-cols-3 gap-x-3 gap-y-3 text-[11px]">
            <IdField label="Student ID" value={props.studentId} mono />
            <IdField label="Level" value={`Lv ${props.level}`} />
            <IdField label="Mentor" value="Raman" />
            <IdField label="Issued" value={props.issueDate} />
            <IdField label="Expires" value={props.expiryDate} />
            <IdField label="Member" value={props.memberSince} />
          </div>

          {/* Progress */}
          <div className="relative mt-5">
            <div className="flex justify-between text-[10px] opacity-85 mb-1.5">
              <span className="font-semibold">XP progress</span>
              <span className="tabular-nums">{props.inLevel}/{props.span}</span>
            </div>
            <div className="h-2 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full transition-[width] duration-700"
                style={{
                  width: `${props.pct}%`,
                  background: "linear-gradient(90deg, #ffffff, #e0e7ff)",
                }}
              />
            </div>
          </div>

          {/* Footer: signature + QR */}
          <footer className="relative mt-5 pt-4 border-t border-white/15 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
            <div className="min-w-0">
              <div className="text-[9px] uppercase tracking-widest opacity-70 font-semibold">Signature</div>
              <div
                className="mt-0.5 text-xl sm:text-2xl leading-none truncate italic"
                style={{ fontFamily: '"Snell Roundhand", "Segoe Script", "Brush Script MT", cursive' }}
              >
                {props.fullName}
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-[10px] opacity-80">
                <Flame className="size-3 text-orange-300" />
                <span className="tabular-nums font-bold">{props.streak}</span>
                <span>day streak</span>
              </div>
            </div>
            <div className="rounded-2xl bg-white p-2.5 shadow-lg shrink-0">
              <QRCodeSVG value={props.shareUrl} size={72} level="M" bgColor="#ffffff" fgColor="#0f172a" />
              <div className="text-[8px] text-center text-slate-500 font-bold mt-1 tracking-widest">SCAN</div>
            </div>
          </footer>
        </article>
      </div>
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

function StatPill({ icon: Icon, value, label, tone }: { icon: any; value: string; label: string; tone?: "success" | "neutral" }) {
  const iconClass = tone === "success"
    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
    : "bg-muted text-foreground/80";
  return (
    <div className="rounded-2xl border border-border bg-card p-3 flex flex-col items-center text-center">
      <div className={`size-9 rounded-xl grid place-items-center mb-1.5 ${iconClass}`}>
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
      <div className="size-8 shrink-0 rounded-lg bg-brand/10 text-brand grid place-items-center">
        <Icon className="size-4" />
      </div>
      <span className="flex-1 text-sm font-semibold truncate">{label}</span>
      <ChevronRight className="size-4 text-muted-foreground group-hover:text-foreground transition shrink-0" />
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
      <div className="size-9 shrink-0 rounded-xl bg-muted grid place-items-center">
        <Icon className="size-[18px] text-foreground/80" />
      </div>
      <span className="flex-1 font-medium text-[15px] truncate">{label}</span>
      <ChevronRight className="size-4 text-muted-foreground shrink-0" />
    </Link>
  );
}

function ReportRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`rounded-2xl border p-3 ${strong ? "border-slate-900/20 bg-slate-50 dark:border-slate-100/20 dark:bg-slate-900/40" : "border-border bg-background"}`}>
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold truncate">{label}</div>
      <div className={`mt-1 font-heading font-black tabular-nums ${strong ? "text-2xl" : "text-xl"}`}>{value}</div>
    </div>
  );
}

function MicroDetail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">{label}</div>
      <div className="mt-0.5 text-sm font-semibold truncate">{value}</div>
    </div>
  );
}
