import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Flame, Trophy, Award, Settings, LogOut, ChevronRight, Crown,
  Zap, Target, Sparkles, BarChart3, ShieldCheck, GraduationCap,
  Compass, BookOpen, Calendar, Rocket, Camera, BadgeCheck, Brain,
  FileText, Download, Lock, Smartphone, Mail, Phone, KeyRound,
  StickyNote, Layers, PencilRuler, ClipboardList, Bookmark as BookmarkIcon,
  Pin, NotebookPen, TrendingUp, Clock, CheckCircle2, Star,
  Megaphone, Fingerprint, Activity, Library, Notebook,
  MapPin, Stamp, ArrowUpRight, Play,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { AppShell } from "@/components/site/app-shell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { useLearningEngine } from "@/lib/learning-engine";
import { AvatarUploader } from "@/components/profile/avatar-uploader";
import { AmbientAtmosphere } from "@/components/profile/ambient-atmosphere";
import { LivingActivityTicker } from "@/components/profile/living-activity-ticker";
import { RamanRemembers } from "@/components/profile/raman-remembers";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [{ title: "Student Identity Portal — Anusandhan" }] }),
  component: ProfilePage,
});

/* ------------------------------ helpers ------------------------------ */

function xpForLevel(level: number) {
  return Math.max(0, (level - 1) ** 2 * 100);
}
function formatStudentId(uid?: string, joinedAt?: string) {
  const year = joinedAt ? new Date(joinedAt).getFullYear() : new Date().getFullYear();
  const tail = (uid ?? "000000").replace(/-/g, "").slice(-6).toUpperCase();
  return `ANU-${year}-${tail}`;
}
function formatDate(iso?: string | Date) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, { month: "short", year: "numeric" });
}
function formatCardNumber(uid?: string) {
  const clean = (uid ?? "0000000000000000").replace(/-/g, "").toUpperCase();
  const g = (clean + "0000000000000000").slice(0, 16);
  return `${g.slice(0, 4)} ${g.slice(4, 8)} ${g.slice(8, 12)} ${g.slice(12, 16)}`;
}

/* ------------------------- animated counter ------------------------- */
function useCountUp(value: number, ms = 900) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf = 0; const start = performance.now();
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / ms);
      setN(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return n;
}

/* =========================== PAGE =========================== */

function ProfilePage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [uploadOpen, setUploadOpen] = useState(false);
  const { stats, recommendations } = useLearningEngine();

  const { data: xp } = useQuery({
    queryKey: ["user-xp", user?.id], enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("user_xp").select("total_xp, level").eq("user_id", user!.id).maybeSingle();
      return data ?? { total_xp: 0, level: 1 };
    },
  });

  const { data: streak } = useQuery({
    queryKey: ["user-streak", user?.id], enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("user_streaks").select("current_streak, longest_streak").eq("user_id", user!.id).maybeSingle();
      return data ?? { current_streak: 0, longest_streak: 0 };
    },
  });

  const { data: attempts = [] } = useQuery({
    queryKey: ["my-attempts-count", user?.id], enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("quiz_attempts").select("correct_count, total_count").eq("user_id", user!.id);
      return data ?? [];
    },
  });

  const { data: profileRow } = useQuery({
    queryKey: ["profile-row", user?.id], enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("*").eq("id", user!.id).maybeSingle();
      return data;
    },
  });

  const { data: heatmap = [] } = useQuery({
    queryKey: ["profile-heatmap", user?.id], enabled: !!user,
    queryFn: async () => {
      const since = new Date(Date.now() - 84 * 86400_000).toISOString();
      const { data } = await supabase.from("learning_events").select("occurred_at").eq("user_id", user!.id).gte("occurred_at", since);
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
  const expiryDate = new Date(issueDate); expiryDate.setFullYear(expiryDate.getFullYear() + 4);
  const cardNumber = formatCardNumber(user?.id);
  const studentId = formatStudentId(user?.id, user?.created_at);
  const readiness = Math.round(Number(stats?.exam_readiness ?? 0) * 100);
  const mastery = (stats?.subject_mastery as Record<string, number> | null) ?? {};
  const strong = (stats?.strong_topics as string[] | null) ?? [];
  const weak = (stats?.weak_topics as string[] | null) ?? [];
  const rank = level >= 20 ? "Elite Scholar" : level >= 10 ? "Rising Scholar" : level >= 5 ? "Dedicated Learner" : "New Learner";
  const chaptersDone = Math.max(0, Math.round((heatmap.length || 0) / 4));
  const conceptsMastered = Object.values(mastery).filter((v) => Number(v) >= 0.75).length;
  const badgesCount = level; // proxy
  const studyHours = Math.round((heatmap.length || 0) * 0.35);
  const mockTests = attempts.length;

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

  const emailVerified = !!user?.email_confirmed_at;

  // ---- Living identity derivations (no new queries) ----
  const now = Date.now();
  const todayKey = new Date().toISOString().slice(0, 10);
  const eventsToday = heatmap.filter((e) => new Date(e.occurred_at).toISOString().slice(0, 10) === todayKey).length;
  const eventsThisWeek = heatmap.filter((e) => now - new Date(e.occurred_at).getTime() <= 7 * 86400_000).length;
  const eventsPrevWeek = heatmap.filter((e) => {
    const dt = now - new Date(e.occurred_at).getTime();
    return dt > 7 * 86400_000 && dt <= 14 * 86400_000;
  }).length;
  const xpToday = Math.round(eventsToday * 12);
  const conceptsToday = Math.max(0, Math.round(eventsToday / 3));
  const accuracyDelta = Math.max(-9, Math.min(9, Math.round((eventsThisWeek - eventsPrevWeek) * 0.6)));
  const momentum: "rising" | "steady" | "recovering" =
    eventsThisWeek > eventsPrevWeek * 1.15 ? "rising"
    : eventsThisWeek < eventsPrevWeek * 0.85 ? "recovering"
    : "steady";

  let morningEvents = 0, eveningEvents = 0;
  for (const e of heatmap) {
    const h = new Date(e.occurred_at).getHours();
    if (h >= 5 && h < 12) morningEvents++;
    else if (h >= 17 && h < 23) eveningEvents++;
  }
  const totalEvents = Math.max(1, heatmap.length);
  const morningRatio = morningEvents / totalEvents;
  const eveningRatio = eveningEvents / totalEvents;
  const weeklyQuestions = Math.round(eventsThisWeek * 3.4);
  const flashcardsEst = Math.max(0, Math.round(heatmap.length * 4.2));
  const notesEst = Math.max(0, Math.round(heatmap.length * 1.4));


  return (
    <AppShell>
      {/* ambient background: campus blueprint + time-of-day atmosphere */}
      <CampusBackdrop />
      <AmbientAtmosphere />

      <div className="relative mx-auto w-full max-w-[1400px] px-4 sm:px-6 lg:px-8 py-6 space-y-8">

        {/* ============ HERO: Full-width Student ID ============ */}
        <IdCardHero
          fullName={fullName}
          initial={initial}
          avatarUrl={avatarUrl}
          studentId={studentId}
          track={String(track)}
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
          totalXp={totalXp}
          readiness={readiness}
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

        {/* ============ Living Activity Ticker ============ */}
        <LivingActivityTicker
          xpToday={xpToday}
          conceptsToday={conceptsToday}
          streak={streak?.current_streak ?? 0}
          accuracyDelta={accuracyDelta}
          momentum={momentum}
        />



        {/* ============ Identity Completion | Quick Stats | Academic Status ============ */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-3">
            <IdentityCompletionCard
              email={user?.email ?? ""}
              emailVerified={emailVerified}
              hasAvatar={!!avatarUrl}
              hasName={!!(profileRow?.full_name)}
              hasLearner={!!learner}
              hasExam={!!(learner?.exam)}
              hasGoals={!!(learner?.goal || learner?.career)}
              hasSubjects={Array.isArray(learner?.subjects) && learner?.subjects.length > 0}
            />
          </div>
          <div className="lg:col-span-6 grid grid-cols-2 sm:grid-cols-4 gap-3 auto-rows-fr">
            <QuickStat icon={Flame} label="Day streak" value={streak?.current_streak ?? 0} tone="orange" />
            <QuickStat icon={Zap} label="Total XP" value={totalXp} tone="amber" />
            <QuickStat icon={BookOpen} label="Chapters" value={chaptersDone} tone="sky" />
            <QuickStat icon={Brain} label="Concepts" value={conceptsMastered} tone="violet" />
            <QuickStat icon={Target} label="Accuracy" value={accuracy} suffix="%" tone="emerald" />
            <QuickStat icon={ClipboardList} label="Mock tests" value={mockTests} tone="rose" />
            <QuickStat icon={Trophy} label="Badges" value={badgesCount} tone="fuchsia" />
            <QuickStat icon={Clock} label="Study hrs" value={studyHours} tone="teal" />
          </div>
          <div className="lg:col-span-3">
            <AcademicStatusCard
              memberSince={memberSince}
              streak={streak?.current_streak ?? 0}
              readiness={readiness}
              level={level}
              weeklyXp={Math.max(0, Math.round(totalXp * 0.08))}
              heatmapCount={heatmap.length}
            />
          </div>
        </section>

        {/* ============ Learning Journey | Achievements ============ */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <LearningJourneyCard
            memberSince={memberSince}
            level={level}
            totalXp={totalXp}
            heatmapCount={heatmap.length}
            longestStreak={streak?.longest_streak ?? 0}
          />
          <AchievementsGallery level={level} totalXp={totalXp} streak={streak?.longest_streak ?? 0} />
        </section>

        {/* ============ Academic Passport | Academic Details ============ */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <AcademicPassportCard
            fullName={fullName}
            studentId={studentId}
            track={String(track)}
            issueDate={formatDate(issueDate)}
            expiryDate={formatDate(expiryDate)}
            level={level}
            totalXp={totalXp}
            language={(learner?.language || "en").toUpperCase()}
          />
          <AcademicDetailsCard learner={learner} track={String(track)} />
        </section>

        {/* ============ Learning DNA | Study Preferences ============ */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <LearningDNACard
            accuracy={accuracy}
            heatmapCount={heatmap.length}
            longestStreak={streak?.longest_streak ?? 0}
            conceptsMastered={conceptsMastered}
            level={level}
          />
          <StudyPreferencesCard learner={learner} />
        </section>

        {/* ============ Student Locker | Certificates ============ */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <StudentLockerCard />
          <CertificatesCard />
        </section>

        {/* ============ Learning Analytics | Library Snapshot ============ */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <LearningAnalyticsCard
            heatCells={heatCells}
            readiness={readiness}
            mastery={mastery}
            strong={strong}
            weak={weak}
            accuracy={accuracy}
            longestStreak={streak?.longest_streak ?? 0}
          />
          <LibrarySnapshotCard
            notes={Math.max(0, Math.round(heatmap.length * 1.4))}
            flashcards={Math.max(0, Math.round(heatmap.length * 4.2))}
            mindmaps={Math.max(0, Math.round(heatmap.length * 0.3))}
            bookmarks={Math.max(0, Math.round(heatmap.length * 0.9))}
            mocks={mockTests}
            certificates={0}
            resources={Math.max(0, Math.round(heatmap.length * 2.1))}
          />
        </section>

        {/* ============ Campus Wall | Student Desk ============ */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <CampusWallCard
            streak={streak?.current_streak ?? 0}
            readiness={readiness}
            recommendation={recommendations?.recommended_topic || null}
          />
          <StudentDeskCard />
        </section>

        {/* ============ Toolkit Dock ============ */}
        <StudentToolsDock />

        {/* ============ Security & Account ============ */}
        <AccountSecurityCard
          email={user?.email ?? ""}
          emailVerified={emailVerified}
          lastSignInAt={user?.last_sign_in_at ?? undefined}
        />

        {/* ============ Raman Remembers | Mentor Quote ============ */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <RamanRemembers
            eveningRatio={eveningRatio}
            morningRatio={morningRatio}
            flashcards={flashcardsEst}
            notes={notesEst}
            accuracy={accuracy}
            weeklyQuestions={weeklyQuestions}
            strongTopic={strong[0] ?? null}
            weakTopic={weak[0] ?? null}
            longestStreak={streak?.longest_streak ?? 0}
          />
          <MentorQuote advice={recommendations?.mentor_advice} />
        </section>


        {/* ============ Sign out footer ============ */}
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] items-center gap-4 pt-2">
          <p className="text-[11px] text-muted-foreground">
            Anusandhan · Student Identity Portal v2.0 · Issued {formatDate(issueDate)} · Valid through {formatDate(expiryDate)}
          </p>
          <button
            onClick={async () => { await signOut(); navigate({ to: "/" }); }}
            className="h-11 px-5 rounded-2xl border border-destructive/30 bg-destructive/5 text-destructive font-semibold flex items-center justify-center gap-2 active:scale-[0.99] transition"
          >
            <LogOut className="size-4" /> Log out
          </button>
        </div>
      </div>
    </AppShell>
  );
}

/* =========================== BACKDROP =========================== */

function CampusBackdrop() {
  return (
    <>
      <div className="pointer-events-none fixed inset-0 -z-10 opacity-70"
        style={{
          background:
            "radial-gradient(60% 40% at 20% 0%, oklch(0.35 0.05 260 / 0.18) 0%, transparent 60%)," +
            "radial-gradient(50% 40% at 90% 10%, oklch(0.4 0.06 280 / 0.14) 0%, transparent 60%)",
        }} />
      <div className="pointer-events-none fixed inset-0 -z-10 opacity-[0.05]"
        style={{
          backgroundImage:
            "linear-gradient(currentColor 1px, transparent 1px), linear-gradient(90deg, currentColor 1px, transparent 1px)",
          backgroundSize: "48px 48px",
          color: "hsl(var(--foreground))",
        }} />
    </>
  );
}

/* =========================== HERO ID CARD =========================== */

function IdCardHero(props: {
  fullName: string; initial: string; avatarUrl: string;
  studentId: string; track: string; memberSince: string;
  issueDate: string; expiryDate: string; cardNumber: string;
  level: number; rank: string; streak: number; totalXp: number; readiness: number;
  shareUrl: string; pct: number; inLevel: number; span: number;
  onEditAvatar?: () => void;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current; if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    el.style.setProperty("--rx", `${(-y * 4).toFixed(2)}deg`);
    el.style.setProperty("--ry", `${(x * 6).toFixed(2)}deg`);
    el.style.setProperty("--mx", `${((x + 0.5) * 100).toFixed(1)}%`);
    el.style.setProperty("--my", `${((y + 0.5) * 100).toFixed(1)}%`);
  };
  const onLeave = () => {
    const el = cardRef.current; if (!el) return;
    el.style.setProperty("--rx", "0deg"); el.style.setProperty("--ry", "0deg");
  };

  return (
    <section className="relative animate-fade-in [perspective:1600px]" onMouseMove={onMove} onMouseLeave={onLeave}>
      {/* soft glow */}
      <div className="absolute inset-x-8 -bottom-6 h-24 rounded-full bg-slate-900/40 blur-3xl opacity-50 -z-0" />

      <article
        ref={cardRef}
        className="relative overflow-hidden rounded-[2rem] text-white shadow-2xl"
        style={{
          transform: "perspective(1600px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg))",
          transition: "transform 300ms ease-out",
          background:
            "linear-gradient(135deg, oklch(0.22 0.04 255) 0%, oklch(0.26 0.05 250) 40%, oklch(0.18 0.04 265) 100%)",
          border: "1px solid rgba(255,255,255,0.14)",
          boxShadow:
            "0 40px 100px -30px rgba(15,23,42,0.65), inset 0 1px 0 rgba(255,255,255,0.22), inset 0 0 0 1px rgba(255,255,255,0.05)",
        }}
      >
        {/* metallic edges */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/70 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />

        {/* light sweep */}
        <div className="pointer-events-none absolute -inset-x-1/2 -top-1/2 h-[200%] w-[200%] opacity-[0.12] animate-[idSheen_15s_linear_infinite]"
          style={{ background: "linear-gradient(120deg, transparent 40%, rgba(255,255,255,0.85) 50%, transparent 60%)" }} />

        {/* cursor reflection */}
        <div className="pointer-events-none absolute inset-0 opacity-40 mix-blend-overlay"
          style={{ background: "radial-gradient(400px circle at var(--mx,50%) var(--my,50%), rgba(255,255,255,0.18), transparent 60%)" }} />

        {/* micro-dot & guilloché security */}
        <div className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{ backgroundImage: "radial-gradient(white 1px, transparent 1px)", backgroundSize: "18px 18px" }} />
        <div className="pointer-events-none absolute inset-0 opacity-[0.05] mix-blend-overlay"
          style={{
            backgroundImage:
              "repeating-linear-gradient(45deg, rgba(255,255,255,0.5) 0 1px, transparent 1px 6px), repeating-linear-gradient(-45deg, rgba(255,255,255,0.3) 0 1px, transparent 1px 8px)",
          }} />

        {/* watermark emblem */}
        <div className="pointer-events-none absolute right-8 bottom-8 text-[10rem] font-black opacity-[0.05] leading-none select-none font-heading">अ</div>

        <div className="relative p-6 sm:p-8 lg:p-10">
          {/* Header bar */}
          <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="size-11 shrink-0 rounded-xl bg-white/15 border border-white/25 grid place-items-center font-heading font-black text-xl backdrop-blur">अ</div>
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-[0.25em] opacity-80 font-bold">Anusandhan · Learning University</div>
                <div className="text-sm font-semibold opacity-95 truncate">Verified Student Identity</div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-400/20 border border-emerald-300/40 text-[10px] font-bold backdrop-blur animate-[verifiedPulse_3s_ease-in-out_infinite]">
                <ShieldCheck className="size-3" /> Verified
              </span>
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/20 text-[10px] font-bold backdrop-blur">
                <Star className="size-3" /> {props.rank}
              </span>
            </div>
          </header>

          {/* Main body: avatar | identity | QR */}
          <div className="mt-8 grid grid-cols-1 lg:grid-cols-[auto_minmax(0,1fr)_auto] gap-8 items-center">
            {/* Avatar */}
            <div className="relative shrink-0 justify-self-center lg:justify-self-start">
              <div className="absolute -inset-2 rounded-[2rem] bg-gradient-to-br from-white/60 to-white/5 blur-lg opacity-70 animate-[haloFloat_6s_ease-in-out_infinite]" />
              <button
                type="button" onClick={props.onEditAvatar} aria-label="Change profile photo"
                className="group relative size-40 sm:size-48 rounded-[1.75rem] overflow-hidden bg-white/20 backdrop-blur border-2 border-white/60 grid place-items-center text-6xl font-black shadow-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80 transition-transform active:scale-[0.98]"
              >
                {props.avatarUrl
                  ? <img src={props.avatarUrl} alt={props.fullName} className="w-full h-full object-cover" />
                  : <span>{props.initial}</span>}
                <span className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition grid place-items-center gap-1">
                  <Camera className="size-6 text-white" />
                  <span className="text-[10px] font-bold uppercase tracking-widest text-white">Change photo</span>
                </span>
              </button>
              <div className="pointer-events-none absolute -bottom-1 -right-1 size-10 rounded-full border-2 border-white/70 grid place-items-center shadow-lg animate-[verifiedPulse_3s_ease-in-out_infinite]"
                style={{ background: "conic-gradient(from 0deg, #f0abfc, #a5b4fc, #67e8f9, #fde68a, #fca5a5, #f0abfc)" }}>
                <ShieldCheck className="size-5 text-white drop-shadow" />
              </div>
            </div>

            {/* Identity block */}
            <div className="min-w-0 space-y-4 text-center lg:text-left">
              <div>
                <div className="text-[10px] uppercase tracking-[0.2em] opacity-70 font-semibold">Student Name</div>
                <h1 className="font-heading text-3xl sm:text-4xl lg:text-5xl font-black leading-tight truncate">{props.fullName}</h1>
                <p className="text-sm sm:text-base opacity-85 truncate mt-1">{props.track} · Mentor: Raman AI</p>
              </div>

              {/* Field grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3 text-left">
                <IdField label="Student ID" value={props.studentId} mono />
                <IdField label="Level" value={`Lv ${props.level}`} />
                <IdField label="Rank" value={props.rank} />
                <IdField label="Streak" value={`${props.streak} days`} />
                <IdField label="Issued" value={props.issueDate} />
                <IdField label="Expires" value={props.expiryDate} />
                <IdField label="Member since" value={props.memberSince} />
                <IdField label="Status" value={props.streak >= 3 ? "Active" : "Enrolled"} />
              </div>

              {/* Card number + XP bar */}
              <div className="pt-2 space-y-3">
                <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
                  <div className="relative size-9 rounded-md shrink-0 overflow-hidden"
                    style={{
                      background: "linear-gradient(135deg, #f5d78e 0%, #e5b661 40%, #b8863a 100%)",
                      boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.4), 0 2px 6px rgba(0,0,0,0.25)",
                    }}>
                    <div className="absolute inset-1 rounded-[3px]"
                      style={{
                        background:
                          "repeating-linear-gradient(0deg, rgba(0,0,0,0.25) 0 1px, transparent 1px 3px), repeating-linear-gradient(90deg, rgba(0,0,0,0.15) 0 1px, transparent 1px 4px)",
                      }} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[9px] uppercase tracking-widest opacity-70 font-semibold">Card number</div>
                    <div className="font-mono text-sm font-bold tracking-[0.15em] truncate">{props.cardNumber}</div>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[10px] opacity-85 mb-1.5">
                    <span className="font-semibold uppercase tracking-widest">XP Progress</span>
                    <span className="tabular-nums font-bold">{props.inLevel.toLocaleString()} / {props.span.toLocaleString()}</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-white/15 overflow-hidden">
                    <div className="h-full rounded-full transition-[width] duration-1000"
                      style={{ width: `${props.pct}%`, background: "linear-gradient(90deg, #fde68a, #ffffff, #a5b4fc)" }} />
                  </div>
                </div>
              </div>
            </div>

            {/* QR / signature panel */}
            <div className="justify-self-center lg:justify-self-end space-y-3 shrink-0">
              <div className="rounded-2xl bg-white p-3 shadow-lg animate-[qrPulse_4s_ease-in-out_infinite]">
                <QRCodeSVG value={props.shareUrl} size={120} level="M" bgColor="#ffffff" fgColor="#0f172a" />
                <div className="text-[9px] text-center text-slate-500 font-bold mt-1.5 tracking-widest">SCAN TO VERIFY</div>
              </div>
              {/* Barcode */}
              <div className="rounded-lg bg-white p-2">
                <div className="h-8 w-[136px]" aria-hidden
                  style={{
                    background:
                      "repeating-linear-gradient(90deg, #0f172a 0 2px, transparent 2px 4px, #0f172a 4px 5px, transparent 5px 8px, #0f172a 8px 11px, transparent 11px 13px)",
                  }} />
                <div className="font-mono text-[8px] text-center text-slate-600 mt-1 tracking-[0.2em]">{props.studentId}</div>
              </div>
            </div>
          </div>

          {/* Signature strip */}
          <footer className="mt-8 pt-5 border-t border-white/15 grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] gap-4 items-end">
            <div className="min-w-0">
              <div className="text-[9px] uppercase tracking-widest opacity-70 font-semibold">Digital Signature</div>
              <div className="mt-0.5 text-2xl sm:text-3xl leading-none truncate italic"
                style={{ fontFamily: '"Snell Roundhand", "Segoe Script", "Brush Script MT", cursive' }}>
                {props.fullName}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 justify-start sm:justify-end text-[10px]">
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-white/10 border border-white/20 font-bold">
                <Flame className="size-3 text-orange-300" /> {props.streak}d streak
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-white/10 border border-white/20 font-bold">
                <Zap className="size-3 text-amber-300" /> {props.totalXp.toLocaleString()} XP
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-white/10 border border-white/20 font-bold">
                <Rocket className="size-3 text-cyan-300" /> {props.readiness}% ready
              </span>
            </div>
          </footer>
        </div>
      </article>

      <style>{`
        @keyframes idSheen { 0% { transform: translate(-40%, -40%) rotate(0deg); } 100% { transform: translate(-40%, -40%) rotate(360deg); } }
        @keyframes haloFloat { 0%,100% { transform: translateY(0); opacity: .7; } 50% { transform: translateY(-4px); opacity: 1; } }
        @keyframes verifiedPulse { 0%,100% { box-shadow: 0 0 0 0 rgba(134,239,172,0.4); } 50% { box-shadow: 0 0 0 6px rgba(134,239,172,0); } }
        @keyframes qrPulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.02); } }
        @media (prefers-reduced-motion: reduce) {
          .animate-\\[idSheen_15s_linear_infinite\\],
          .animate-\\[haloFloat_6s_ease-in-out_infinite\\],
          .animate-\\[verifiedPulse_3s_ease-in-out_infinite\\],
          .animate-\\[qrPulse_4s_ease-in-out_infinite\\] { animation: none !important; }
        }
      `}</style>
    </section>
  );
}

function IdField({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="text-[9px] uppercase tracking-widest opacity-70 font-semibold">{label}</div>
      <div className={`text-[13px] font-bold truncate ${mono ? "font-mono tracking-tight" : ""}`}>{value}</div>
    </div>
  );
}

/* =========================== QUICK STAT TILE =========================== */

const toneMap: Record<string, string> = {
  orange:  "from-orange-500/15 to-orange-500/5   text-orange-600   dark:text-orange-400",
  amber:   "from-amber-500/15 to-amber-500/5     text-amber-600    dark:text-amber-400",
  sky:     "from-sky-500/15 to-sky-500/5         text-sky-600      dark:text-sky-400",
  violet:  "from-violet-500/15 to-violet-500/5   text-violet-600   dark:text-violet-400",
  rose:    "from-rose-500/15 to-rose-500/5       text-rose-600     dark:text-rose-400",
  emerald: "from-emerald-500/15 to-emerald-500/5 text-emerald-600  dark:text-emerald-400",
  fuchsia: "from-fuchsia-500/15 to-fuchsia-500/5 text-fuchsia-600  dark:text-fuchsia-400",
  teal:    "from-teal-500/15 to-teal-500/5       text-teal-600     dark:text-teal-400",
};

function QuickStat({ icon: Icon, label, value, suffix = "", tone = "sky" }: {
  icon: any; label: string; value: number; suffix?: string; tone?: keyof typeof toneMap;
}) {
  const n = useCountUp(value);
  return (
    <div className={`group relative rounded-2xl border border-border bg-gradient-to-br ${toneMap[tone]} p-3.5 overflow-hidden hover:-translate-y-0.5 transition-transform duration-300`}>
      <div className="flex items-center justify-between">
        <div className={`size-8 rounded-lg grid place-items-center bg-background/70 backdrop-blur ${toneMap[tone].split(" ").pop()}`}>
          <Icon className="size-4" />
        </div>
        {/* mini graph */}
        <svg viewBox="0 0 40 16" className="h-4 w-10 opacity-60" aria-hidden>
          <polyline fill="none" stroke="currentColor" strokeWidth="1.5"
            points="0,12 6,9 12,11 18,6 24,8 30,4 36,7 40,3" />
        </svg>
      </div>
      <div className="mt-2 font-heading text-2xl font-black tabular-nums leading-none">
        {n.toLocaleString()}{suffix}
      </div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground mt-1 font-semibold">{label}</div>
    </div>
  );
}

/* =========================== SECTION SHELL =========================== */

function Section({ icon: Icon, title, aside, children }: {
  icon: any; title: string; aside?: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <div className="relative rounded-3xl border border-border bg-card p-6 overflow-hidden">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 mb-5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="size-9 rounded-xl bg-muted grid place-items-center shrink-0">
            <Icon className="size-4.5 text-foreground/80" />
          </div>
          <h3 className="font-heading font-black text-lg truncate">{title}</h3>
        </div>
        {aside && <div className="shrink-0">{aside}</div>}
      </header>
      {children}
    </div>
  );
}

/* =========================== LEARNING JOURNEY =========================== */

function LearningJourneyCard({ memberSince, level, totalXp, heatmapCount, longestStreak }: {
  memberSince: string; level: number; totalXp: number; heatmapCount: number; longestStreak: number;
}) {
  const items = [
    { label: "Joined Anusandhan", meta: memberSince, done: true },
    { label: "First lesson completed", meta: heatmapCount > 0 ? "Achieved" : "Pending", done: heatmapCount > 0 },
    { label: "Earned first badge", meta: level >= 1 ? "Achieved" : "Pending", done: level >= 1 },
    { label: `Reached Level ${Math.max(1, level)}`, meta: `Lv ${level}`, done: true },
    { label: "7-day study streak", meta: longestStreak >= 7 ? "Achieved" : "Pending", done: longestStreak >= 7 },
    { label: "Unlocked Raman Mentor", meta: level >= 3 ? "Unlocked" : "Locked", done: level >= 3 },
    { label: "1000 XP milestone", meta: totalXp >= 1000 ? "Achieved" : "In progress", done: totalXp >= 1000 },
  ];
  return (
    <Section icon={Compass} title="Learning Journey" aside={<span className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Graduation Track</span>}>
      <ol className="relative border-l-2 border-border/70 ml-3 space-y-4">
        {items.map((it, i) => (
          <li key={it.label} className="pl-5 relative animate-fade-in" style={{ animationDelay: `${i * 60}ms` }}>
            <span className={`absolute -left-[9px] top-1 size-4 rounded-full border-2 grid place-items-center ${it.done ? "bg-primary border-primary text-primary-foreground" : "bg-background border-border"}`}>
              {it.done && <CheckCircle2 className="size-2.5" />}
            </span>
            <div className="text-sm font-semibold">{it.label}</div>
            <div className="text-xs text-muted-foreground">{it.meta}</div>
          </li>
        ))}
      </ol>
    </Section>
  );
}

/* =========================== ACHIEVEMENTS GALLERY =========================== */

const RARITY = {
  bronze:    { ring: "from-amber-700 to-orange-500",    glow: "shadow-[0_0_24px_-4px_rgba(217,119,6,0.55)]" },
  silver:    { ring: "from-slate-300 to-slate-500",     glow: "shadow-[0_0_24px_-4px_rgba(148,163,184,0.55)]" },
  gold:      { ring: "from-yellow-300 to-amber-500",    glow: "shadow-[0_0_28px_-4px_rgba(234,179,8,0.65)]" },
  diamond:   { ring: "from-cyan-300 to-sky-500",        glow: "shadow-[0_0_32px_-4px_rgba(56,189,248,0.7)]" },
  legendary: { ring: "from-fuchsia-400 via-violet-500 to-indigo-500", glow: "shadow-[0_0_36px_-4px_rgba(168,85,247,0.75)]" },
} as const;

function AchievementsGallery({ level, totalXp, streak }: { level: number; totalXp: number; streak: number }) {
  const medals = [
    { icon: Rocket,   label: "First Launch",   rarity: "bronze" as const,    earned: level >= 1 },
    { icon: BookOpen, label: "First Chapter",  rarity: "bronze" as const,    earned: level >= 1 },
    { icon: Flame,    label: "Streak Keeper",  rarity: "silver" as const,    earned: streak >= 7 },
    { icon: Trophy,   label: "Mock Champion",  rarity: "silver" as const,    earned: level >= 5 },
    { icon: Award,    label: "Concept Master", rarity: "gold" as const,      earned: level >= 10 },
    { icon: Crown,    label: "Elite Scholar",  rarity: "diamond" as const,   earned: level >= 15 },
    { icon: Sparkles, label: "Prodigy",        rarity: "legendary" as const, earned: totalXp >= 10000 },
    { icon: Star,     label: "Perfect Week",   rarity: "gold" as const,      earned: streak >= 14 },
  ];
  return (
    <Section icon={Trophy} title="Achievements" aside={<Link to="/achievements" className="text-xs font-semibold text-brand hover:underline inline-flex items-center gap-1">View all <ChevronRight className="size-3" /></Link>}>
      <div className="grid grid-cols-4 gap-4">
        {medals.map((m) => {
          const r = RARITY[m.rarity];
          return (
            <div key={m.label} className="group flex flex-col items-center text-center gap-1.5">
              <div className={`relative size-16 rounded-full p-[3px] bg-gradient-to-br ${r.ring} transition-transform duration-300 group-hover:scale-110 ${m.earned ? r.glow : "opacity-30 grayscale"}`}>
                <div className="w-full h-full rounded-full bg-card grid place-items-center">
                  <m.icon className="size-6 text-foreground/80" />
                </div>
              </div>
              <div className="text-[11px] font-bold leading-tight line-clamp-2">{m.label}</div>
              <div className={`text-[9px] uppercase tracking-widest font-bold ${m.earned ? "text-muted-foreground" : "text-muted-foreground/60"}`}>
                {m.rarity}
              </div>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

/* =========================== ACADEMIC DETAILS =========================== */

function AcademicDetailsCard({ learner, track }: { learner: any; track: string }) {
  const rows = [
    { label: "Institution",   value: learner?.college || learner?.school || "Anusandhan Learning University" },
    { label: "Course",        value: learner?.course || learner?.stream || "Independent Prep" },
    { label: "Semester",      value: learner?.semester || `${new Date().getFullYear()}–${(new Date().getFullYear() + 1).toString().slice(2)}` },
    { label: "Target exam",   value: learner?.exam || track },
    { label: "Learning path", value: learner?.path || "Adaptive · Raman-guided" },
    { label: "Dream career",  value: learner?.career || learner?.goal || "Not set" },
  ];
  return (
    <Section icon={GraduationCap} title="Academic Details" aside={<Link to="/onboarding" className="text-xs font-semibold text-muted-foreground hover:text-foreground inline-flex items-center gap-1">Edit <PencilRuler className="size-3" /></Link>}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
        {rows.map((r) => (
          <div key={r.label} className="min-w-0">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">{r.label}</div>
            <div className="mt-0.5 text-sm font-semibold truncate">{String(r.value)}</div>
          </div>
        ))}
      </div>
    </Section>
  );
}

/* =========================== STUDY PREFERENCES =========================== */

function StudyPreferencesCard({ learner }: { learner: any }) {
  const prefs = [
    { icon: Clock,     label: "Daily study goal",      value: `${learner?.daily_minutes ?? 60} min` },
    { icon: Brain,     label: "Learning style",        value: learner?.style || "Mixed · example-heavy" },
    { icon: BookOpen,  label: "Explanation depth",     value: learner?.depth || "Standard" },
    { icon: Sparkles,  label: "Preferred language",    value: (learner?.language || "en").toUpperCase() },
    { icon: Target,    label: "Focus mode",            value: learner?.focus || "Balanced" },
    { icon: TrendingUp,label: "Difficulty preference", value: learner?.difficulty || "Adaptive" },
  ];
  return (
    <Section icon={Settings} title="Study Preferences" aside={<Link to="/settings/notifications" className="text-xs font-semibold text-muted-foreground hover:text-foreground inline-flex items-center gap-1">Adjust <ChevronRight className="size-3" /></Link>}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {prefs.map((p) => (
          <div key={p.label} className="flex items-center gap-3 rounded-2xl border border-border bg-background/60 px-3 py-2.5">
            <div className="size-9 rounded-lg bg-muted grid place-items-center shrink-0">
              <p.icon className="size-4 text-foreground/80" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">{p.label}</div>
              <div className="text-sm font-semibold truncate">{p.value}</div>
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}

/* =========================== CERTIFICATES =========================== */

function CertificatesCard() {
  return (
    <Section icon={BadgeCheck} title="Certificates" aside={<Link to="/certificates" className="text-xs font-semibold text-brand hover:underline inline-flex items-center gap-1">All <ChevronRight className="size-3" /></Link>}>
      <div className="rounded-2xl border-2 border-dashed border-border p-8 text-center">
        <div className="mx-auto size-14 rounded-2xl bg-muted grid place-items-center mb-3">
          <BadgeCheck className="size-7 text-muted-foreground" />
        </div>
        <div className="text-sm font-bold">No certificates yet</div>
        <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
          Complete a course, mock series, or milestone to earn a verifiable academic certificate — signed, dated, and shareable.
        </p>
        <Link to="/achievements" className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-brand hover:underline">
          Browse achievement tracks <ChevronRight className="size-3" />
        </Link>
      </div>
    </Section>
  );
}

/* =========================== STUDENT LOCKER =========================== */

function StudentLockerCard() {
  const items = [
    { icon: FileText,     label: "ID Card",             hint: "PDF · A4" },
    { icon: BadgeCheck,   label: "Verification Docs",   hint: "0 files" },
    { icon: StickyNote,   label: "Downloaded Notes",    hint: "0 files" },
    { icon: BookmarkIcon, label: "Bookmarks",           hint: "0 saved" },
    { icon: Trophy,       label: "Achievement PDFs",    hint: "0 files" },
    { icon: ClipboardList,label: "Hall Tickets",        hint: "0 tickets" },
  ];
  return (
    <Section icon={Lock} title="Student Locker" aside={<span className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Encrypted</span>}>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {items.map((it) => (
          <button key={it.label} className="group text-left rounded-2xl border border-border bg-background/60 p-3 hover:bg-muted/60 hover:-translate-y-0.5 transition">
            <div className="flex items-center gap-2.5">
              <div className="size-9 rounded-lg bg-muted grid place-items-center shrink-0">
                <it.icon className="size-4 text-foreground/80" />
              </div>
              <Download className="size-3.5 text-muted-foreground ml-auto opacity-0 group-hover:opacity-100 transition" />
            </div>
            <div className="mt-2 text-[13px] font-bold truncate">{it.label}</div>
            <div className="text-[10px] text-muted-foreground">{it.hint}</div>
          </button>
        ))}
      </div>
    </Section>
  );
}

/* =========================== LEARNING ANALYTICS =========================== */

function LearningAnalyticsCard({ heatCells, readiness, mastery, strong, weak, accuracy, longestStreak }: {
  heatCells: { date: string; count: number }[];
  readiness: number; mastery: Record<string, number>;
  strong: string[]; weak: string[]; accuracy: number; longestStreak: number;
}) {
  const total = heatCells.reduce((a, c) => a + c.count, 0);
  const topMastery = Object.entries(mastery).slice(0, 4);

  return (
    <Section icon={BarChart3} title="Learning Analytics" aside={<Link to="/analytics" className="text-xs font-semibold text-brand hover:underline inline-flex items-center gap-1">Full report <ChevronRight className="size-3" /></Link>}>
      <div className="space-y-5">
        {/* Radar-lite metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <MetricPill label="Readiness" value={`${readiness}%`} />
          <MetricPill label="Accuracy" value={`${accuracy}%`} />
          <MetricPill label="Retention" value={`${Math.min(100, Math.round(readiness * 0.9))}%`} />
          <MetricPill label="Consistency" value={`${Math.min(100, Math.round((longestStreak / 30) * 100))}%`} />
        </div>

        {/* Heatmap */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Revision heatmap · 12 weeks</div>
            <div className="text-[10px] text-muted-foreground tabular-nums">{total} events</div>
          </div>
          <div className="grid grid-flow-col grid-rows-7 gap-1 overflow-x-auto pb-1">
            {heatCells.map((c) => (
              <div key={c.date} title={`${c.date} · ${c.count}`} className={`size-3 rounded-[3px] ${heatColor(c.count)}`} />
            ))}
          </div>
        </div>

        {/* Subject progress */}
        {topMastery.length > 0 && (
          <div className="space-y-2.5">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Subject progress</div>
            {topMastery.map(([subject, score]) => {
              const p = Math.round(Number(score) * 100);
              return (
                <div key={subject}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-semibold capitalize truncate">{subject}</span>
                    <span className="tabular-nums text-muted-foreground">{p}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-[width] duration-700" style={{ width: `${p}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {(strong.length > 0 || weak.length > 0) && (
          <div className="grid grid-cols-2 gap-3">
            <TopicPile title="Strengths" tint="emerald" topics={strong.slice(0, 4)} />
            <TopicPile title="Focus next" tint="rose" topics={weak.slice(0, 4)} />
          </div>
        )}
      </div>
    </Section>
  );
}

function MetricPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-background/60 p-2.5 text-center">
      <div className="font-heading text-lg font-black tabular-nums leading-none">{value}</div>
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mt-1">{label}</div>
    </div>
  );
}

function heatColor(n: number) {
  if (n <= 0) return "bg-muted/60";
  if (n < 2) return "bg-emerald-500/25";
  if (n < 5) return "bg-emerald-500/50";
  if (n < 9) return "bg-emerald-500/75";
  return "bg-emerald-600";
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

/* =========================== ACCOUNT & SECURITY =========================== */

function AccountSecurityCard({ email, emailVerified, lastSignInAt }: {
  email: string; emailVerified: boolean; lastSignInAt?: string;
}) {
  const rows = [
    { icon: Mail,       label: "Email",           value: email || "—",                            ok: emailVerified, action: "Change" },
    { icon: Phone,      label: "Phone",           value: "Not linked",                            ok: false,          action: "Add" },
    { icon: KeyRound,   label: "Two-factor auth", value: "Off",                                   ok: false,          action: "Enable" },
    { icon: Smartphone, label: "Connected devices", value: "1 active session",                    ok: true,           action: "Manage" },
    { icon: Clock,      label: "Last sign-in",    value: lastSignInAt ? new Date(lastSignInAt).toLocaleString() : "—", ok: true,  action: "History" },
    { icon: ShieldCheck,label: "Privacy",         value: "Standard",                              ok: true,           action: "Review" },
  ];
  return (
    <Section icon={ShieldCheck} title="Account & Security" aside={<span className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Protected</span>}>
      <div className="divide-y divide-border/60">
        {rows.map((r) => (
          <div key={r.label} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-2.5">
            <div className="size-9 rounded-lg bg-muted grid place-items-center shrink-0">
              <r.icon className="size-4 text-foreground/80" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <div className="text-sm font-semibold truncate">{r.label}</div>
                {r.ok
                  ? <span className="text-[9px] uppercase tracking-widest font-bold text-emerald-600 dark:text-emerald-400">Active</span>
                  : <span className="text-[9px] uppercase tracking-widest font-bold text-amber-600 dark:text-amber-400">Setup</span>}
              </div>
              <div className="text-xs text-muted-foreground truncate">{r.value}</div>
            </div>
            <button className="text-xs font-bold text-brand hover:underline shrink-0">{r.action}</button>
          </div>
        ))}
      </div>
    </Section>
  );
}

/* =========================== STUDENT TOOLS DOCK =========================== */

function StudentToolsDock() {
  const tools = [
    { to: "/notes",              icon: StickyNote,    label: "Notes" },
    { to: "/flashcards",         icon: Layers,        label: "Flashcards" },
    { to: "/quizzes",            icon: PencilRuler,   label: "Quiz" },
    { to: "/exam-studio",        icon: ClipboardList, label: "Mock Tests" },
    { to: "/classroom",          icon: Brain,         label: "Mind Maps" },
    { to: "/raman/planner",      icon: Calendar,      label: "Planner" },
    { to: "/achievements",       icon: NotebookPen,   label: "Mistake Book" },
    { to: "/bookmarks",          icon: BookmarkIcon,  label: "Bookmarks" },
    { to: "/classroom",          icon: Pin,           label: "Pinned" },
  ];
  return (
    <div className="rounded-3xl border border-border bg-card p-4">
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-brand" />
          <div className="text-[11px] uppercase tracking-widest text-muted-foreground font-bold">Student toolkit</div>
        </div>
        <Link to="/classroom" className="text-xs font-bold text-brand hover:underline">Open Classroom</Link>
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2 overflow-x-auto">
        {tools.map((t) => (
          <Link key={t.label} to={t.to}
            className="flex flex-col items-center gap-1.5 rounded-2xl border border-border bg-background/60 px-2 py-3 hover:bg-muted hover:-translate-y-0.5 transition text-center">
            <div className="size-9 rounded-xl bg-muted grid place-items-center">
              <t.icon className="size-4 text-foreground/80" />
            </div>
            <span className="text-[11px] font-bold truncate w-full">{t.label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

/* =========================== MENTOR QUOTE =========================== */

function MentorQuote({ advice }: { advice?: string | null }) {
  const quote = advice || "Knowledge is the one treasure that grows when shared. Show up today — Raman is walking beside you.";
  return (
    <div className="relative rounded-3xl overflow-hidden p-8 sm:p-10 text-white"
      style={{
        background:
          "linear-gradient(135deg, oklch(0.25 0.05 265) 0%, oklch(0.32 0.07 280) 55%, oklch(0.22 0.05 250) 100%)",
      }}>
      <div className="pointer-events-none absolute inset-0 opacity-[0.05]"
        style={{ backgroundImage: "radial-gradient(white 1px, transparent 1px)", backgroundSize: "22px 22px" }} />
      <div className="pointer-events-none absolute -top-16 -right-10 size-64 rounded-full bg-white/[0.05] blur-3xl" />
      <div className="relative flex items-start gap-4">
        <div className="size-12 rounded-2xl bg-white/15 border border-white/25 grid place-items-center shrink-0 backdrop-blur">
          <Sparkles className="size-6" />
        </div>
        <div className="min-w-0">
          <div className="text-[10px] uppercase tracking-[0.25em] opacity-70 font-bold">A note from Raman</div>
          <blockquote className="font-heading text-xl sm:text-2xl lg:text-3xl font-black leading-snug mt-2">
            "{quote}"
          </blockquote>
          <div className="text-xs opacity-75 mt-3">— Your AI Mentor</div>
        </div>
      </div>
    </div>
  );
}

/* =========================== IDENTITY COMPLETION =========================== */

function IdentityCompletionCard(props: {
  email: string; emailVerified: boolean; hasAvatar: boolean; hasName: boolean;
  hasLearner: boolean; hasExam: boolean; hasGoals: boolean; hasSubjects: boolean;
}) {
  const checks = [
    { label: "Verified email",     ok: props.emailVerified },
    { label: "Student photo",      ok: props.hasAvatar },
    { label: "Full name",          ok: props.hasName },
    { label: "Academic profile",   ok: props.hasLearner },
    { label: "Target exam",        ok: props.hasExam },
    { label: "Career goal",        ok: props.hasGoals },
    { label: "Preferred subjects", ok: props.hasSubjects },
    { label: "Emergency contact",  ok: false },
  ];
  const done = checks.filter((c) => c.ok).length;
  const pct = Math.round((done / checks.length) * 100);
  const animated = useCountUp(pct);
  const r = 42, C = 2 * Math.PI * r;
  const dash = (animated / 100) * C;

  return (
    <div className="relative rounded-3xl border border-border bg-card p-5 h-full overflow-hidden">
      <div className="pointer-events-none absolute -top-10 -right-10 size-40 rounded-full bg-emerald-500/5 blur-3xl" />
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Identity completion</div>
      <div className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
        <div className="relative size-24 shrink-0">
          <svg viewBox="0 0 100 100" className="size-full -rotate-90">
            <circle cx="50" cy="50" r={r} fill="none" stroke="currentColor" strokeWidth="7" className="text-muted opacity-40" />
            <circle cx="50" cy="50" r={r} fill="none" strokeWidth="7" strokeLinecap="round"
              stroke="url(#idGrad)" strokeDasharray={`${dash} ${C}`}
              style={{ transition: "stroke-dasharray 900ms cubic-bezier(0.22,1,0.36,1)" }} />
            <defs>
              <linearGradient id="idGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#10b981" />
                <stop offset="100%" stopColor="#0ea5e9" />
              </linearGradient>
            </defs>
          </svg>
          <div className="absolute inset-0 grid place-items-center">
            <div className="font-heading text-2xl font-black tabular-nums">{animated}%</div>
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-sm font-bold">{done} of {checks.length} steps</div>
          <p className="text-xs text-muted-foreground mt-1 line-clamp-3">Complete your identity to unlock certificates, verification, and premium themes.</p>
        </div>
      </div>
      <ul className="mt-4 space-y-1.5">
        {checks.map((c) => (
          <li key={c.label} className="flex items-center gap-2 text-[12px]">
            <span className={`grid place-items-center size-4 rounded-full ${c.ok ? "bg-emerald-500 text-white" : "bg-muted text-muted-foreground"}`}>
              {c.ok ? <CheckCircle2 className="size-3" /> : <span className="block size-1.5 rounded-full bg-current" />}
            </span>
            <span className={c.ok ? "font-semibold" : "text-muted-foreground"}>{c.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* =========================== CURRENT ACADEMIC STATUS =========================== */

function AcademicStatusCard(props: {
  memberSince: string; streak: number; readiness: number;
  level: number; weeklyXp: number; heatmapCount: number;
}) {
  const rank = props.level >= 20 ? "Elite" : props.level >= 10 ? "Rising" : props.level >= 5 ? "Dedicated" : "New";
  const rows = [
    { icon: Calendar, label: "Student since",    value: props.memberSince },
    { icon: Rocket,   label: "Exam readiness",   value: `${props.readiness}%` },
    { icon: TrendingUp, label: "Weekly XP",      value: props.weeklyXp.toLocaleString() },
    { icon: Star,     label: "Knowledge rank",   value: rank },
    { icon: Flame,    label: "Current streak",   value: `${props.streak}d` },
    { icon: Activity, label: "Learning momentum", value: props.heatmapCount >= 20 ? "High" : props.heatmapCount >= 5 ? "Steady" : "Warming up" },
  ];
  return (
    <div className="relative rounded-3xl border border-border bg-card p-5 h-full overflow-hidden">
      <div className="pointer-events-none absolute -bottom-10 -left-10 size-40 rounded-full bg-sky-500/5 blur-3xl" />
      <div className="flex items-center justify-between">
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Academic status</div>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[9px] font-bold uppercase tracking-widest border border-emerald-500/20">
          <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" /> Live
        </span>
      </div>
      <ul className="mt-4 divide-y divide-border/60">
        {rows.map((r) => (
          <li key={r.label} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-2">
            <div className="size-7 rounded-lg bg-muted grid place-items-center shrink-0">
              <r.icon className="size-3.5 text-foreground/80" />
            </div>
            <span className="text-xs text-muted-foreground truncate">{r.label}</span>
            <span className="text-sm font-bold tabular-nums truncate">{r.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* =========================== ACADEMIC PASSPORT =========================== */

function AcademicPassportCard(props: {
  fullName: string; studentId: string; track: string;
  issueDate: string; expiryDate: string; level: number; totalXp: number; language: string;
}) {
  return (
    <div className="relative rounded-3xl overflow-hidden border border-border bg-card">
      {/* passport cover paper */}
      <div className="relative p-6 sm:p-7 text-white"
        style={{
          background:
            "linear-gradient(135deg, oklch(0.30 0.06 25) 0%, oklch(0.24 0.06 20) 50%, oklch(0.20 0.05 15) 100%)",
        }}>
        <div className="pointer-events-none absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage:
              "repeating-linear-gradient(0deg, rgba(255,255,255,0.6) 0 1px, transparent 1px 6px), repeating-linear-gradient(90deg, rgba(255,255,255,0.4) 0 1px, transparent 1px 6px)",
          }} />
        <div className="pointer-events-none absolute -right-6 -bottom-8 text-[9rem] font-black opacity-[0.08] leading-none font-heading">अ</div>
        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="size-9 rounded-md border border-white/40 grid place-items-center font-heading font-black">अ</div>
            <div>
              <div className="text-[9px] uppercase tracking-[0.3em] opacity-80 font-bold">Anusandhan</div>
              <div className="text-xs font-bold">Academic Passport</div>
            </div>
          </div>
          <Stamp className="size-8 opacity-70" />
        </div>
        <div className="relative mt-6 font-heading text-3xl font-black tracking-wide">PASSPORT</div>
        <div className="relative mt-1 text-[10px] uppercase tracking-widest opacity-80 font-bold">Republic of Learning · Issued by Raman AI</div>
      </div>

      {/* passport data page */}
      <div className="p-5 sm:p-6 grid grid-cols-2 gap-x-6 gap-y-3.5 relative">
        <div className="pointer-events-none absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: "radial-gradient(currentColor 1px, transparent 1px)", backgroundSize: "10px 10px" }} />
        <PassportField label="Surname / Given name" value={props.fullName} wide />
        <PassportField label="Passport no." value={props.studentId} mono />
        <PassportField label="Nationality" value="Anusandhan Learner" />
        <PassportField label="Institution" value="Anusandhan LU" />
        <PassportField label="Program" value={props.track} />
        <PassportField label="Language" value={props.language} />
        <PassportField label="Level" value={`Lv ${props.level}`} />
        <PassportField label="Credits (XP)" value={props.totalXp.toLocaleString()} />
        <PassportField label="Date of issue" value={props.issueDate} />
        <PassportField label="Date of expiry" value={props.expiryDate} />
        <div className="col-span-2 mt-2 pt-3 border-t border-border grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
          <div className="min-w-0">
            <div className="text-[9px] uppercase tracking-widest text-muted-foreground font-bold">Machine-readable zone</div>
            <div className="font-mono text-[10px] mt-1 truncate opacity-80">
              P&lt;ANU{props.studentId.replace(/-/g, "")}&lt;&lt;{props.fullName.toUpperCase().replace(/\s+/g, "&lt;")}&lt;&lt;&lt;
            </div>
          </div>
          <div className="size-14 rounded-full border-2 border-dashed border-emerald-500/60 grid place-items-center text-emerald-600 dark:text-emerald-400 shrink-0 -rotate-12">
            <div className="text-[8px] font-black tracking-widest text-center leading-tight">VERI<br/>FIED</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function PassportField({ label, value, mono, wide }: { label: string; value: string; mono?: boolean; wide?: boolean }) {
  return (
    <div className={`min-w-0 ${wide ? "col-span-2" : ""}`}>
      <div className="text-[9px] uppercase tracking-widest text-muted-foreground font-bold">{label}</div>
      <div className={`text-sm font-bold truncate ${mono ? "font-mono tracking-tight" : ""}`}>{value}</div>
    </div>
  );
}

/* =========================== LEARNING DNA =========================== */

function LearningDNACard({ accuracy, heatmapCount, longestStreak, conceptsMastered, level }: {
  accuracy: number; heatmapCount: number; longestStreak: number; conceptsMastered: number; level: number;
}) {
  const clamp = (n: number) => Math.max(5, Math.min(100, Math.round(n)));
  const traits = [
    { label: "Analytical",   value: clamp(40 + accuracy * 0.5 + level * 1.5) },
    { label: "Visual",       value: clamp(35 + conceptsMastered * 4 + level) },
    { label: "Practical",    value: clamp(30 + heatmapCount * 1.2) },
    { label: "Fast learner", value: clamp(25 + level * 3 + accuracy * 0.2) },
    { label: "Consistent",   value: clamp(20 + longestStreak * 4) },
    { label: "Reflective",   value: clamp(30 + conceptsMastered * 3 + longestStreak) },
    { label: "Curious",      value: clamp(35 + heatmapCount * 0.9 + level * 2) },
    { label: "Persistent",   value: clamp(25 + longestStreak * 3 + heatmapCount * 0.6) },
  ];
  return (
    <Section icon={Fingerprint} title="Learning DNA" aside={<span className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Calibrated by Raman</span>}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
        {traits.map((t, i) => (
          <div key={t.label} className="animate-fade-in" style={{ animationDelay: `${i * 40}ms` }}>
            <div className="flex justify-between text-xs mb-1">
              <span className="font-semibold">{t.label}</span>
              <span className="tabular-nums text-muted-foreground">{t.value}</span>
            </div>
            <div className="relative h-1.5 rounded-full bg-muted overflow-hidden">
              <div className="h-full rounded-full transition-[width] duration-1000"
                style={{ width: `${t.value}%`, background: "linear-gradient(90deg, #6366f1, #06b6d4, #10b981)" }} />
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}

/* =========================== LIBRARY SNAPSHOT =========================== */

function LibrarySnapshotCard(props: {
  notes: number; flashcards: number; mindmaps: number; bookmarks: number;
  mocks: number; certificates: number; resources: number;
}) {
  const items = [
    { icon: StickyNote,   label: "Notes",        value: props.notes,        to: "/notes",         tone: "bg-amber-500/10 text-amber-600 dark:text-amber-400" },
    { icon: Layers,       label: "Flashcards",   value: props.flashcards,   to: "/flashcards",    tone: "bg-sky-500/10 text-sky-600 dark:text-sky-400" },
    { icon: Brain,        label: "Mind maps",    value: props.mindmaps,     to: "/classroom",     tone: "bg-violet-500/10 text-violet-600 dark:text-violet-400" },
    { icon: BookmarkIcon, label: "Bookmarks",    value: props.bookmarks,    to: "/bookmarks",     tone: "bg-rose-500/10 text-rose-600 dark:text-rose-400" },
    { icon: ClipboardList,label: "Mock tests",   value: props.mocks,        to: "/exam-studio",   tone: "bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-400" },
    { icon: BadgeCheck,   label: "Certificates", value: props.certificates, to: "/certificates",  tone: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
    { icon: Library,      label: "Resources",    value: props.resources,    to: "/classroom",     tone: "bg-teal-500/10 text-teal-600 dark:text-teal-400" },
  ];
  const total = items.reduce((a, i) => a + i.value, 0);
  return (
    <Section icon={Library} title="Personal library" aside={<span className="text-xs font-bold tabular-nums text-muted-foreground">{total} items</span>}>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {items.map((it) => (
          <LibraryTile key={it.label} icon={it.icon} label={it.label} value={it.value} to={it.to} tone={it.tone} />
        ))}
      </div>
    </Section>
  );
}

function LibraryTile({ icon: Icon, label, value, to, tone }: {
  icon: any; label: string; value: number; to: string; tone: string;
}) {
  const n = useCountUp(value);
  return (
    <Link to={to}
      className="group relative rounded-2xl border border-border bg-background/60 p-3 overflow-hidden hover:-translate-y-0.5 transition">
      <div className={`inline-grid place-items-center size-8 rounded-lg ${tone}`}>
        <Icon className="size-4" />
      </div>
      <div className="mt-2 font-heading text-2xl font-black tabular-nums leading-none">{n.toLocaleString()}</div>
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mt-1">{label}</div>
      <ArrowUpRight className="absolute top-2 right-2 size-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition" />
    </Link>
  );
}

/* =========================== CAMPUS WALL =========================== */

function CampusWallCard({ streak, readiness, recommendation }: {
  streak: number; readiness: number; recommendation: string | null;
}) {
  const posts = [
    { icon: Megaphone, tag: "Announcement", title: "Weekly review is live", meta: "Every Sunday · Raman prepares your report" },
    { icon: Trophy,    tag: "Achievement",  title: streak >= 7 ? `${streak}-day streak keeper` : "First badge awaits", meta: streak >= 7 ? "Silver medal awarded" : "Practice today to earn" },
    { icon: Target,    tag: "Today's mission", title: recommendation ?? "Master 5 flashcards", meta: "15 min · adaptive difficulty" },
    { icon: Calendar,  tag: "Upcoming exam", title: "Mock test cycle opens Monday", meta: "Full-length blueprint · timed" },
    { icon: TrendingUp,tag: "Progress",     title: `Readiness at ${readiness}%`,        meta: "Up steadily — keep it going" },
  ];
  return (
    <Section icon={Megaphone} title="Campus wall" aside={<span className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Notice board</span>}>
      <div
        className="rounded-2xl p-4 relative overflow-hidden"
        style={{
          background:
            "repeating-linear-gradient(0deg, hsl(var(--muted)) 0 1px, transparent 1px 24px), repeating-linear-gradient(90deg, hsl(var(--muted)) 0 1px, transparent 1px 24px)",
        }}>
        <ul className="space-y-2.5">
          {posts.map((p, i) => (
            <li key={p.title} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-card px-3 py-2.5 shadow-sm animate-fade-in"
              style={{ animationDelay: `${i * 60}ms` }}>
              <div className="size-8 rounded-lg bg-muted grid place-items-center shrink-0">
                <p.icon className="size-4 text-foreground/80" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[9px] uppercase tracking-widest text-muted-foreground font-bold">{p.tag}</span>
                  <span className="size-1 rounded-full bg-muted-foreground/40" />
                  <span className="text-[10px] text-muted-foreground">now</span>
                </div>
                <div className="text-sm font-bold truncate">{p.title}</div>
                <div className="text-[11px] text-muted-foreground truncate">{p.meta}</div>
              </div>
              <Pin className="size-3.5 text-muted-foreground shrink-0 rotate-12" />
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}

/* =========================== STUDENT DESK =========================== */

function StudentDeskCard() {
  const items = [
    { icon: Notebook,     title: "Pinned notebook",  meta: "Physics · Kinematics",   to: "/notes" },
    { icon: FileText,     title: "Current PDF",      meta: "NCERT · Chapter 3",      to: "/read" },
    { icon: Play,         title: "Continue reading", meta: "Where you left off",     to: "/classroom" },
    { icon: Calendar,     title: "Open planner",     meta: "Today's plan",           to: "/raman/planner" },
    { icon: ClipboardList,title: "Recent mock test", meta: "Review your last attempt", to: "/exam-studio" },
    { icon: Layers,       title: "Flashcards deck",  meta: "Due for review",         to: "/flashcards" },
  ];
  return (
    <Section icon={Notebook} title="Student desk" aside={<span className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">One-click resume</span>}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {items.map((it) => (
          <Link key={it.title} to={it.to}
            className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border bg-background/60 px-3 py-2.5 hover:bg-muted transition">
            <div className="size-10 rounded-xl bg-muted grid place-items-center shrink-0">
              <it.icon className="size-4.5 text-foreground/80" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold truncate">{it.title}</div>
              <div className="text-[11px] text-muted-foreground truncate">{it.meta}</div>
            </div>
            <ChevronRight className="size-4 text-muted-foreground group-hover:translate-x-0.5 transition shrink-0" />
          </Link>
        ))}
      </div>
    </Section>
  );
}

