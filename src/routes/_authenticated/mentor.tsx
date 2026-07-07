import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Sparkles, Trophy, Flame, Brain, Target, Clock, TrendingUp, Award, BookOpenCheck,
  Layers, FileText, Network, Image as ImageIcon, Wand2, GraduationCap, CalendarRange,
  Bookmark, Share2, Download, Lightbulb, Heart, Compass, Users, GraduationCap as GradCap,
  Activity, Zap, ChevronRight, Quote, MapPin, Briefcase, BookOpen, Star, Dna,
  PlayCircle, AlertCircle, CheckCircle2, Eye,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/site/app-shell";
import { MarkdownView } from "@/components/ai/markdown-view";
import { InteractiveMessage } from "@/components/ai/interactive-message";
import {
  getMentorSnapshot, buildRecoveryPack, oneClickRevisionPack, buildExamReplay,
  getReadinessScores, getLearningJourney, getStudyDNA, getMotivation,
  getCareerSuggestions, getParentReport, getTeacherInsight,
} from "@/lib/mentor";
import { SectionErrorBoundary } from "@/components/ui/section-error-boundary";

export const Route = createFileRoute("/_authenticated/mentor")({
  head: () => ({
    meta: [
      { title: "Raman AI Mentor — Anusandhan" },
      { name: "description", content: "Your personal AI mentor: weekly summary, recovery pack, exam replay, readiness scores, learning journey, and study DNA." },
    ],
  }),
  component: MentorPage,
});

type Tab =
  | "mentor" | "recovery" | "revision" | "replay" | "readiness"
  | "journey" | "dna" | "motivation" | "career" | "parent" | "teacher";

const TABS: { key: Tab; label: string; icon: any; badge?: string }[] = [
  { key: "mentor", label: "AI Mentor", icon: Sparkles, badge: "Flagship" },
  { key: "recovery", label: "Recovery 2.0", icon: Activity },
  { key: "revision", label: "1-Click Pack", icon: Zap },
  { key: "replay", label: "Exam Replay", icon: PlayCircle },
  { key: "readiness", label: "Readiness", icon: Target },
  { key: "journey", label: "Journey", icon: MapPin },
  { key: "dna", label: "Study DNA", icon: Dna },
  { key: "motivation", label: "Motivation", icon: Heart },
  { key: "career", label: "Career", icon: Compass },
  { key: "parent", label: "Parent", icon: Users },
  { key: "teacher", label: "Teacher", icon: GradCap },
];

const QUICK_ACTIONS = [
  { label: "Ask Raman", to: "/ai/nova", icon: Sparkles },
  { label: "Notes", to: "/ai/notes", icon: FileText },
  { label: "Flashcards", to: "/ai/flashcards-studio", icon: Layers },
  { label: "Mind Map", to: "/ai/mind-maps", icon: Network },
  { label: "Infographic", to: "/ai/infographics", icon: ImageIcon },
  { label: "Quiz", to: "/ai/quiz-studio", icon: Wand2 },
  { label: "Study Plan", to: "/ai/study-planner", icon: CalendarRange },
  { label: "Mock Test", to: "/ai/mock-tests", icon: GraduationCap },
];

function PlaceholderBadge() {
  return (
    <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 border border-amber-200">
      <Sparkles className="size-2.5" /> AI Placeholder
    </span>
  );
}

function GlassCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`relative rounded-2xl border border-white/40 bg-white/70 backdrop-blur-xl shadow-sm hover:shadow-md transition-all ${className}`}>
      {children}
    </div>
  );
}

function QuickActionsBar() {
  const handleShare = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (typeof navigator !== "undefined" && (navigator as any).share) {
        await (navigator as any).share({ title: "Anusandhan · Mentor", url });
      } else if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied to clipboard");
      }
    } catch { /* user cancelled */ }
  };
  const handleDownload = () => {
    if (typeof window !== "undefined") window.print();
  };
  return (
    <div className="flex flex-wrap gap-2">
      {QUICK_ACTIONS.map((a) => (
        <Link
          key={a.to}
          to={a.to}
          className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full border border-border bg-card hover:bg-muted transition"
        >
          <a.icon className="size-3.5" /> {a.label}
        </Link>
      ))}
      <Link
        to="/bookmarks"
        className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full border border-border bg-card hover:bg-muted"
      >
        <Bookmark className="size-3.5" /> Bookmark
      </Link>
      <button
        type="button"
        onClick={handleShare}
        className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full border border-border bg-card hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Share2 className="size-3.5" /> Share
      </button>
      <button
        type="button"
        onClick={handleDownload}
        className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full border border-border bg-card hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Download className="size-3.5" /> Download
      </button>
    </div>
  );
}

function MentorView() {
  const s = useMemo(() => getMentorSnapshot(), []);
  const stats = [
    { label: "Hours Studied", value: s.weekly.hoursStudied.toFixed(1), icon: Clock, color: "text-blue-600" },
    { label: "Tests Taken", value: s.weekly.testsTaken, icon: GraduationCap, color: "text-purple-600" },
    { label: "Notes", value: s.weekly.notesCreated, icon: FileText, color: "text-emerald-600" },
    { label: "Cards Reviewed", value: s.weekly.flashcardsReviewed, icon: Layers, color: "text-amber-600" },
    { label: "XP Earned", value: s.weekly.xpEarned, icon: Trophy, color: "text-pink-600" },
    { label: "Improvement", value: `+${s.weekly.improvement}%`, icon: TrendingUp, color: "text-green-600" },
  ];
  return (
    <div className="space-y-6 animate-fade-in">
      <GlassCard className="overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 via-purple-500/10 to-pink-500/10" />
        <div className="relative p-6 md:p-8">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div className="size-10 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-md">
                  <Sparkles className="size-5 text-white" />
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Your AI Mentor</div>
                  <h2 className="text-2xl font-bold">Hello, I'm Raman</h2>
                </div>
                <PlaceholderBadge />
              </div>
              <p className="text-muted-foreground max-w-2xl">
                I've reviewed your week. Here's a personalized mentorship plan based on your patterns, strengths, and forgotten topics.
              </p>
            </div>
            <Link to="/ai/nova" className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 text-white text-sm font-semibold shadow-md hover:shadow-lg transition">
              <Sparkles className="size-4" /> Chat with Raman
            </Link>
          </div>
        </div>
      </GlassCard>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {stats.map((st) => (
          <GlassCard key={st.label} className="p-4">
            <st.icon className={`size-5 mb-2 ${st.color}`} />
            <div className="text-2xl font-bold">{st.value}</div>
            <div className="text-xs text-muted-foreground">{st.label}</div>
          </GlassCard>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <GlassCard className="p-5">
          <div className="flex items-center gap-2 mb-3">
            <Star className="size-4 text-yellow-500" />
            <h3 className="font-bold">Strengths</h3>
          </div>
          <ul className="text-sm space-y-2">
            <li><span className="text-muted-foreground">Subject:</span> <span className="font-semibold">{s.strongestSubject}</span></li>
            <li><span className="text-muted-foreground">Chapter:</span> <span className="font-semibold">{s.strongestChapter}</span></li>
            <li><span className="text-muted-foreground">Most improved topic:</span> <span className="font-semibold text-green-600">{s.mostImprovedTopic}</span></li>
            <li><span className="text-muted-foreground">Consistency:</span> <span className="font-semibold">{s.consistency}%</span></li>
          </ul>
        </GlassCard>
        <GlassCard className="p-5">
          <div className="flex items-center gap-2 mb-3">
            <AlertCircle className="size-4 text-red-500" />
            <h3 className="font-bold">Focus Areas</h3>
          </div>
          <ul className="text-sm space-y-2">
            <li><span className="text-muted-foreground">Weakest subject:</span> <span className="font-semibold text-red-600">{s.weakestSubject}</span></li>
            <li><span className="text-muted-foreground">Weakest chapter:</span> <span className="font-semibold">{s.weakestChapter}</span></li>
            <li><span className="text-muted-foreground">Frequently forgotten:</span> <span className="font-semibold">{s.forgottenTopics.join(", ")}</span></li>
          </ul>
        </GlassCard>
      </div>

      <GlassCard className="p-5 bg-gradient-to-br from-blue-50 to-purple-50">
        <div className="flex items-center gap-2 mb-2">
          <Quote className="size-4 text-purple-600" />
          <h3 className="font-bold">Motivation from Raman</h3>
          <PlaceholderBadge />
        </div>
        <p className="text-sm italic">{s.motivation}</p>
      </GlassCard>

      <div className="grid md:grid-cols-2 gap-4">
        <GlassCard className="p-5">
          <h3 className="font-bold mb-3 flex items-center gap-2"><Target className="size-4 text-blue-600" /> Today's Plan</h3>
          <p className="text-sm text-muted-foreground mb-3">{s.dailyRecommendation}</p>
          <div className="text-xs font-semibold mb-1.5 text-muted-foreground uppercase">Weekly goals</div>
          <ul className="space-y-1.5 text-sm">
            {s.weeklyGoals.map((g, i) => (
              <li key={i} className="flex items-start gap-2"><CheckCircle2 className="size-4 text-blue-500 mt-0.5 shrink-0" />{g}</li>
            ))}
          </ul>
        </GlassCard>
        <GlassCard className="p-5">
          <h3 className="font-bold mb-3 flex items-center gap-2"><Flame className="size-4 text-orange-500" /> Revision Priority</h3>
          <ol className="space-y-2 text-sm">
            {s.revisionPriority.map((t, i) => (
              <li key={i} className="flex items-center gap-3">
                <span className="size-6 rounded-full bg-gradient-to-br from-orange-400 to-red-500 text-white text-xs font-bold flex items-center justify-center">{i + 1}</span>
                {t}
              </li>
            ))}
          </ol>
        </GlassCard>
      </div>

      <div>
        <h3 className="font-bold mb-3 flex items-center gap-2"><Lightbulb className="size-4 text-amber-500" /> Suggestions from Raman <PlaceholderBadge /></h3>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
          {[
            { label: "Mock Test", value: s.suggestedMockTest, icon: GraduationCap, to: "/ai/mock-tests" },
            { label: "Flashcards", value: s.suggestedFlashcards, icon: Layers, to: "/ai/flashcards-studio" },
            { label: "Notes", value: s.suggestedNotes, icon: FileText, to: "/ai/notes" },
            { label: "Mind Map", value: s.suggestedMindMap, icon: Network, to: "/ai/mind-maps" },
            { label: "Infographic", value: s.suggestedInfographic, icon: ImageIcon, to: "/ai/infographics" },
            { label: "Quiz", value: s.suggestedQuiz, icon: Wand2, to: "/ai/quiz-studio" },
          ].map((sug) => (
            <Link key={sug.label} to={sug.to} className="group">
              <GlassCard className="p-4 h-full group-hover:border-blue-300 transition">
                <div className="flex items-center gap-2 mb-1">
                  <sug.icon className="size-4 text-blue-600" />
                  <span className="text-xs font-bold uppercase text-muted-foreground">{sug.label}</span>
                </div>
                <div className="font-semibold text-sm">{sug.value}</div>
                <div className="text-xs text-blue-600 mt-2 flex items-center gap-1">Open <ChevronRight className="size-3" /></div>
              </GlassCard>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function RecoveryView() {
  const pack = useMemo(() => buildRecoveryPack(), []);
  const items = [
    { label: "Personalized Notes", value: pack.notes, icon: FileText, to: "/ai/notes" },
    { label: "Flashcards", value: pack.flashcards, icon: Layers, to: "/ai/flashcards-studio" },
    { label: "Mind Map", value: pack.mindMap, icon: Network, to: "/ai/mind-maps" },
    { label: "Infographic", value: pack.infographic, icon: ImageIcon, to: "/ai/infographics" },
    { label: "Quiz", value: pack.quiz, icon: Wand2, to: "/ai/quiz-studio" },
    { label: "Study Planner", value: pack.studyPlan, icon: CalendarRange, to: "/ai/study-planner" },
    { label: "Wrong Question Collection", value: pack.wrongCollection, icon: BookOpenCheck, to: "/compete" },
    { label: "Formula Sheet", value: pack.formulaSheet, icon: FileText, to: "/ai/notes" },
    { label: "Revision Sheet", value: pack.revisionSheet, icon: FileText, to: "/ai/notes" },
  ];
  return (
    <div className="space-y-6 animate-fade-in">
      <GlassCard className="p-6 bg-gradient-to-br from-purple-50 via-pink-50 to-orange-50">
        <div className="flex items-center gap-2 mb-2">
          <Activity className="size-5 text-purple-600" />
          <h2 className="text-2xl font-bold">AI Recovery Mode 2.0</h2>
          <PlaceholderBadge />
        </div>
        <p className="text-sm text-muted-foreground">Automatically generated after every mock test — a complete recovery toolkit tailored to your weak spots.</p>
      </GlassCard>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
        {items.map((it) => (
          <Link key={it.label} to={it.to}>
            <GlassCard className="p-4 h-full hover:border-purple-300 transition">
              <div className="flex items-center gap-2 mb-2">
                <it.icon className="size-4 text-purple-600" />
                <span className="font-semibold text-sm">{it.label}</span>
              </div>
              <p className="text-xs text-muted-foreground">{it.value}</p>
              <div className="text-xs text-purple-600 mt-3 flex items-center gap-1">Open <ChevronRight className="size-3" /></div>
            </GlassCard>
          </Link>
        ))}
      </div>

      <div className="grid md:grid-cols-3 gap-3">
        <GlassCard className="p-4">
          <h4 className="font-bold text-sm mb-2 flex items-center gap-1"><Brain className="size-4 text-blue-600" /> Memory Tricks</h4>
          <ul className="text-xs space-y-1 text-muted-foreground">{pack.memoryTricks.map((t) => <li key={t}>• {t}</li>)}</ul>
        </GlassCard>
        <GlassCard className="p-4">
          <h4 className="font-bold text-sm mb-2 flex items-center gap-1"><Star className="size-4 text-amber-500" /> Important Facts</h4>
          <ul className="text-xs space-y-1 text-muted-foreground">{pack.importantFacts.map((t) => <li key={t}>• {t}</li>)}</ul>
        </GlassCard>
        <GlassCard className="p-4">
          <h4 className="font-bold text-sm mb-2 flex items-center gap-1"><AlertCircle className="size-4 text-red-500" /> Common Mistakes</h4>
          <ul className="text-xs space-y-1 text-muted-foreground">{pack.commonMistakes.map((t) => <li key={t}>• {t}</li>)}</ul>
        </GlassCard>
      </div>

      <GlassCard className="p-4">
        <h4 className="font-bold text-sm mb-2 flex items-center gap-1"><Wand2 className="size-4 text-purple-600" /> Similar Questions</h4>
        <div className="flex flex-wrap gap-2">
          {pack.similarQuestions.map((q) => (
            <span key={q} className="text-xs px-3 py-1.5 rounded-full bg-purple-50 border border-purple-200 text-purple-700">{q}</span>
          ))}
        </div>
      </GlassCard>
    </div>
  );
}

function RevisionPackView() {
  const [topic, setTopic] = useState("Organic Chemistry");
  const pack = useMemo(() => oneClickRevisionPack(topic), [topic]);
  const [aiText, setAiText] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const onGenerate = async () => {
    setBusy(true); setAiText("");
    try {
      const { generateRevisionPack } = await import("@/lib/ai.functions");
      const res: any = await generateRevisionPack({ data: { topic } });
      setAiText(String(res?.content ?? ""));
    } catch (e: any) {
      const { toast } = await import("sonner");
      toast.error(e?.message || "Failed to generate pack");
    } finally { setBusy(false); }
  };
  return (
    <div className="space-y-6 animate-fade-in">
      <GlassCard className="p-6 bg-gradient-to-br from-amber-50 to-orange-50">
        <div className="flex items-center gap-2 mb-3">
          <Zap className="size-5 text-orange-600" />
          <h2 className="text-2xl font-bold">One-Click Revision Pack</h2>
          <PlaceholderBadge />
        </div>
        <p className="text-sm text-muted-foreground mb-4">Pick a chapter and generate a complete revision toolkit instantly.</p>
        <div className="flex flex-wrap gap-2 items-center">
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="px-4 py-2 rounded-xl border border-border bg-card text-sm flex-1 min-w-[200px]"
            placeholder="Enter chapter or topic"
          />
          <button onClick={onGenerate} disabled={busy} className="px-4 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-red-500 text-white text-sm font-semibold shadow-md hover:shadow-lg transition disabled:opacity-60">
            {busy ? "Generating…" : "Generate Pack"}
          </button>
        </div>
        {aiText && (
          <div className="mt-4 p-4 rounded-2xl bg-white/70 border border-orange-200 text-sm max-h-80 overflow-auto">
            <InteractiveMessage id="mentor-pack" text={aiText} />
          </div>
        )}
      </GlassCard>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
        {pack.items.map((it) => (
          <GlassCard key={it.kind} className="p-4">
            <div className="text-xs font-bold uppercase text-orange-600 mb-1">{it.kind}</div>
            <div className="font-semibold text-sm mb-3">{it.title}</div>
            <Link to={it.route} className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 hover:text-orange-700">
              {it.cta} <ChevronRight className="size-3" />
            </Link>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}


function ReplayView() {
  const r = useMemo(() => buildExamReplay(), []);
  const colorFor = (s: string) => ({
    answered: "bg-green-100 text-green-700 border-green-200",
    skipped: "bg-muted text-muted-foreground border-border",
    changed: "bg-amber-100 text-amber-700 border-amber-200",
    guessed: "bg-pink-100 text-pink-700 border-pink-200",
    tooFast: "bg-blue-100 text-blue-700 border-blue-200",
    tooSlow: "bg-red-100 text-red-700 border-red-200",
  }[s] || "");
  return (
    <div className="space-y-6 animate-fade-in">
      <GlassCard className="p-6 bg-gradient-to-br from-indigo-50 to-blue-50">
        <div className="flex items-center gap-2 mb-2">
          <PlayCircle className="size-5 text-indigo-600" />
          <h2 className="text-2xl font-bold">AI Exam Hall Replay</h2>
          <PlaceholderBadge />
        </div>
        <p className="text-sm text-muted-foreground">Relive your last attempt and understand exactly how time, confidence, and focus shaped your score.</p>
      </GlassCard>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <GlassCard className="p-4 text-center">
          <Eye className="size-5 mx-auto text-indigo-600 mb-1" />
          <div className="text-2xl font-bold">{r.focus}</div>
          <div className="text-xs text-muted-foreground">Focus Score</div>
        </GlassCard>
        <GlassCard className="p-4 text-center">
          <Activity className="size-5 mx-auto text-red-500 mb-1" />
          <div className="text-2xl font-bold">{r.stress}</div>
          <div className="text-xs text-muted-foreground">Stress Level</div>
        </GlassCard>
        <GlassCard className="p-4 text-center">
          <Clock className="size-5 mx-auto text-blue-600 mb-1" />
          <div className="text-2xl font-bold">{Math.round(r.events.reduce((a, b) => a + b.timeSec, 0) / r.events.length)}s</div>
          <div className="text-xs text-muted-foreground">Avg/Question</div>
        </GlassCard>
        <GlassCard className="p-4 text-center">
          <TrendingUp className="size-5 mx-auto text-green-600 mb-1" />
          <div className="text-2xl font-bold">{Math.round(r.events.reduce((a, b) => a + b.confidence, 0) / r.events.length)}%</div>
          <div className="text-xs text-muted-foreground">Avg Confidence</div>
        </GlassCard>
      </div>

      <GlassCard className="p-5">
        <h3 className="font-bold mb-3">Question Timeline</h3>
        <div className="grid grid-cols-10 gap-1.5">
          {r.events.map((e) => (
            <div key={e.qIndex} className={`aspect-square rounded-lg border text-xs font-bold flex items-center justify-center ${colorFor(e.status)}`} title={`Q${e.qIndex} • ${e.status} • ${e.timeSec}s`}>
              {e.qIndex}
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 mt-4 text-xs">
          {["answered", "tooFast", "tooSlow", "changed", "skipped", "guessed"].map((s) => (
            <span key={s} className={`px-2 py-1 rounded-full border ${colorFor(s)}`}>{s}</span>
          ))}
        </div>
      </GlassCard>

      <div className="grid md:grid-cols-2 gap-4">
        <GlassCard className="p-5">
          <h3 className="font-bold mb-3 flex items-center gap-2"><Activity className="size-4 text-indigo-600" /> Confidence Timeline</h3>
          <div className="flex items-end gap-1 h-32">
            {r.events.map((e) => (
              <div key={e.qIndex} className="flex-1 bg-gradient-to-t from-indigo-500 to-purple-500 rounded-t" style={{ height: `${e.confidence}%` }} title={`Q${e.qIndex}: ${e.confidence}%`} />
            ))}
          </div>
        </GlassCard>
        <GlassCard className="p-5">
          <h3 className="font-bold mb-3 flex items-center gap-2"><Clock className="size-4 text-blue-600" /> Time Management</h3>
          <div className="flex items-end gap-1 h-32">
            {r.events.map((e) => (
              <div key={e.qIndex} className="flex-1 bg-gradient-to-t from-blue-400 to-cyan-400 rounded-t" style={{ height: `${Math.min(100, e.timeSec)}%` }} title={`Q${e.qIndex}: ${e.timeSec}s`} />
            ))}
          </div>
        </GlassCard>
      </div>

      <GlassCard className="p-5">
        <h3 className="font-bold mb-3 flex items-center gap-2"><Lightbulb className="size-4 text-amber-500" /> Suggested Exam Strategy</h3>
        <ul className="space-y-2 text-sm">
          {r.strategy.map((s, i) => (
            <li key={i} className="flex items-start gap-2"><CheckCircle2 className="size-4 text-green-500 mt-0.5 shrink-0" />{s}</li>
          ))}
        </ul>
      </GlassCard>
    </div>
  );
}

function ReadinessView() {
  const r = getReadinessScores();
  const entries = Object.entries(r) as [keyof typeof r, number][];
  const labelMap: Record<string, string> = {
    examReadiness: "Exam Readiness", confidence: "Confidence", consistency: "Consistency",
    conceptMastery: "Concept Mastery", revisionCompletion: "Revision Completion",
    learningEfficiency: "Learning Efficiency", focus: "Focus", speed: "Speed",
    accuracy: "Accuracy", memoryStrength: "Memory Strength",
  };
  return (
    <div className="space-y-6 animate-fade-in">
      <GlassCard className="p-6 bg-gradient-to-br from-emerald-50 to-teal-50">
        <div className="flex items-center gap-2 mb-2">
          <Target className="size-5 text-emerald-600" />
          <h2 className="text-2xl font-bold">AI Readiness Score</h2>
          <PlaceholderBadge />
        </div>
        <p className="text-sm text-muted-foreground">Ten dimensions of your exam preparation. All values are placeholders until GPT-5.5 is connected.</p>
      </GlassCard>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {entries.map(([k, v]) => (
          <GlassCard key={k} className="p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-semibold">{labelMap[k]}</span>
              <span className="text-2xl font-bold text-emerald-600">{v}</span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-emerald-400 to-teal-500 transition-all" style={{ width: `${v}%` }} />
            </div>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}

function JourneyView() {
  const j = getLearningJourney();
  const iconFor = (k: string) => ({
    login: BookOpen, quiz: BookOpenCheck, mock: GraduationCap, streak: Flame,
    achievement: Award, certificate: Trophy, xp: Sparkles, subject: Brain,
    hours: Clock, revision: Activity, milestone: Star,
  }[k] || Star);
  return (
    <div className="space-y-6 animate-fade-in">
      <GlassCard className="p-6 bg-gradient-to-br from-rose-50 to-pink-50">
        <div className="flex items-center gap-2 mb-2">
          <MapPin className="size-5 text-rose-600" />
          <h2 className="text-2xl font-bold">Your Learning Journey</h2>
        </div>
        <p className="text-sm text-muted-foreground">Every milestone on your path to mastery.</p>
      </GlassCard>
      <GlassCard className="p-6">
        <div className="relative pl-8">
          <div className="absolute left-3 top-0 bottom-0 w-0.5 bg-gradient-to-b from-rose-300 via-purple-300 to-blue-300" />
          {j.map((m, i) => {
            const Icon = iconFor(m.kind);
            return (
              <div key={i} className="relative pb-6 last:pb-0">
                <div className="absolute -left-5 size-6 rounded-full bg-gradient-to-br from-rose-500 to-purple-500 flex items-center justify-center shadow-md">
                  <Icon className="size-3 text-white" />
                </div>
                <div className="text-xs text-muted-foreground">{m.date}</div>
                <div className="font-bold">{m.title}</div>
                <div className="text-sm text-muted-foreground">{m.description}</div>
              </div>
            );
          })}
        </div>
      </GlassCard>
    </div>
  );
}

function DNAView() {
  const d = getStudyDNA();
  return (
    <div className="space-y-6 animate-fade-in">
      <GlassCard className="p-6 bg-gradient-to-br from-violet-50 to-fuchsia-50">
        <div className="flex items-center gap-2 mb-2">
          <Dna className="size-5 text-violet-600" />
          <h2 className="text-2xl font-bold">Your Study DNA</h2>
          <PlaceholderBadge />
        </div>
        <p className="text-sm text-muted-foreground">A personalized learner profile that will evolve as Raman learns more about you.</p>
      </GlassCard>
      <div className="grid md:grid-cols-2 gap-3">
        {[
          ["Learning Style", d.learningStyle],
          ["Preferred Study Time", d.preferredStudyTime],
          ["Fastest Subject", d.fastestSubject],
          ["Slowest Subject", d.slowestSubject],
          ["Revision Frequency", d.revisionFrequency],
          ["Consistency Pattern", d.consistencyPattern],
        ].map(([l, v]) => (
          <GlassCard key={l as string} className="p-4">
            <div className="text-xs font-bold uppercase text-muted-foreground mb-1">{l}</div>
            <div className="font-semibold">{v}</div>
          </GlassCard>
        ))}
        <GlassCard className="p-4 md:col-span-2">
          <div className="text-xs font-bold uppercase text-muted-foreground mb-2">Visual Learner Score</div>
          <div className="flex items-center gap-3">
            <div className="flex-1 h-3 bg-muted rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-violet-500 to-fuchsia-500" style={{ width: `${d.visualLearnerScore}%` }} />
            </div>
            <span className="font-bold text-violet-600">{d.visualLearnerScore}%</span>
          </div>
        </GlassCard>
      </div>
      <div className="grid md:grid-cols-3 gap-3">
        <GlassCard className="p-4">
          <h4 className="font-bold text-sm mb-2 text-green-700">Strong Concepts</h4>
          <ul className="text-xs space-y-1">{d.strongConcepts.map((c) => <li key={c}>✓ {c}</li>)}</ul>
        </GlassCard>
        <GlassCard className="p-4">
          <h4 className="font-bold text-sm mb-2 text-red-700">Weak Concepts</h4>
          <ul className="text-xs space-y-1">{d.weakConcepts.map((c) => <li key={c}>• {c}</li>)}</ul>
        </GlassCard>
        <GlassCard className="p-4">
          <h4 className="font-bold text-sm mb-2 text-blue-700">Learning Preferences</h4>
          <ul className="text-xs space-y-1">{d.preferences.map((c) => <li key={c}>★ {c}</li>)}</ul>
        </GlassCard>
      </div>
    </div>
  );
}

function MotivationView() {
  const m = getMotivation();
  return (
    <div className="space-y-6 animate-fade-in">
      <GlassCard className="p-6 bg-gradient-to-br from-yellow-50 via-orange-50 to-pink-50">
        <div className="flex items-center gap-2 mb-2">
          <Heart className="size-5 text-pink-500" />
          <h2 className="text-2xl font-bold">AI Motivation Center</h2>
        </div>
        <p className="italic text-sm text-muted-foreground">{m.dailyQuote}</p>
      </GlassCard>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <GlassCard className="p-5">
          <Flame className="size-5 text-orange-500 mb-2" />
          <div className="text-3xl font-bold">{m.currentStreak}</div>
          <div className="text-xs text-muted-foreground">Day Streak</div>
        </GlassCard>
        <GlassCard className="p-5">
          <Trophy className="size-5 text-amber-500 mb-2" />
          <div className="font-bold">{m.nextMilestone}</div>
          <div className="text-xs text-muted-foreground">Next Milestone</div>
        </GlassCard>
        <GlassCard className="p-5">
          <Award className="size-5 text-purple-500 mb-2" />
          <div className="font-bold">{m.recentAchievement}</div>
          <div className="text-xs text-muted-foreground">Recent Achievement</div>
        </GlassCard>
        <GlassCard className="p-5">
          <Sparkles className="size-5 text-blue-500 mb-2" />
          <div className="text-3xl font-bold">{m.xpNeeded}</div>
          <div className="text-xs text-muted-foreground">XP to next level</div>
        </GlassCard>
        <GlassCard className="p-5">
          <Target className="size-5 text-emerald-500 mb-2" />
          <div className="font-bold text-sm">{m.weeklyGoal}</div>
          <div className="text-xs text-muted-foreground">Weekly Goal</div>
        </GlassCard>
        <GlassCard className="p-5">
          <Zap className="size-5 text-yellow-500 mb-2" />
          <div className="font-bold text-sm">{m.suggestedChallenge}</div>
          <div className="text-xs text-muted-foreground">Suggested Challenge</div>
        </GlassCard>
      </div>
      <GlassCard className="p-5">
        <h4 className="font-bold mb-2 flex items-center gap-2"><Clock className="size-4 text-blue-500" /> Study Reminder</h4>
        <p className="text-sm text-muted-foreground">{m.studyReminder}</p>
      </GlassCard>
      <GlassCard className="p-5">
        <h4 className="font-bold mb-3 flex items-center gap-2"><Heart className="size-4 text-pink-500" /> Encouragement</h4>
        <ul className="space-y-2 text-sm">
          {m.encouragement.map((e, i) => (
            <li key={i} className="flex items-start gap-2"><Sparkles className="size-4 text-pink-500 mt-0.5 shrink-0" />{e}</li>
          ))}
        </ul>
      </GlassCard>
    </div>
  );
}

function CareerView() {
  const careers = getCareerSuggestions();
  return (
    <div className="space-y-6 animate-fade-in">
      <GlassCard className="p-6 bg-gradient-to-br from-cyan-50 to-blue-50">
        <div className="flex items-center gap-2 mb-2">
          <Compass className="size-5 text-cyan-600" />
          <h2 className="text-2xl font-bold">AI Career Roadmap</h2>
          <PlaceholderBadge />
        </div>
        <p className="text-sm text-muted-foreground">Explore career pathways tailored to your strengths. Will be powered by GPT-5.5 soon.</p>
      </GlassCard>
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {careers.map((c) => (
          <GlassCard key={c.career} className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <Briefcase className="size-5 text-cyan-600" />
              <h3 className="font-bold">{c.career}</h3>
            </div>
            <div className="text-xs font-bold uppercase text-muted-foreground mt-3 mb-1">Required Exams</div>
            <div className="flex flex-wrap gap-1.5">{c.exams.map((e) => <span key={e} className="text-xs px-2 py-0.5 rounded-full bg-cyan-50 border border-cyan-200">{e}</span>)}</div>
            <div className="text-xs font-bold uppercase text-muted-foreground mt-3 mb-1">Skills</div>
            <div className="text-sm">{c.skills.join(" • ")}</div>
            <div className="text-xs font-bold uppercase text-muted-foreground mt-3 mb-1">Study Plan</div>
            <div className="text-sm">{c.studyPlan}</div>
            <div className="text-xs font-bold uppercase text-muted-foreground mt-3 mb-1">Top Colleges</div>
            <div className="text-sm">{c.colleges.join(", ")}</div>
            <div className="text-xs font-bold uppercase text-muted-foreground mt-3 mb-1">Scholarships</div>
            <div className="text-sm text-muted-foreground">{c.scholarships.join(", ")}</div>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}

function ParentView() {
  const p = getParentReport();
  const stats = [
    { label: "Study Hours", value: p.studyHours, icon: Clock },
    { label: "Quiz Average", value: `${p.quizAverage}%`, icon: BookOpenCheck },
    { label: "Mock Average", value: `${p.mockAverage}%`, icon: GraduationCap },
    { label: "Weekly Progress", value: `+${p.weeklyProgress}%`, icon: TrendingUp },
    { label: "Attendance", value: `${p.attendance}%`, icon: CheckCircle2 },
    { label: "Achievements", value: p.achievements, icon: Award },
    { label: "Revision Done", value: `${p.revisionCompletion}%`, icon: Activity },
  ];
  return (
    <div className="space-y-6 animate-fade-in">
      <GlassCard className="p-6 bg-gradient-to-br from-blue-50 to-indigo-50">
        <div className="flex items-center gap-2 mb-2">
          <Users className="size-5 text-blue-600" />
          <h2 className="text-2xl font-bold">Parent Progress Report</h2>
          <PlaceholderBadge />
        </div>
        <p className="text-sm text-muted-foreground">A weekly snapshot designed for parents. Shareable PDF coming soon.</p>
      </GlassCard>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {stats.map((s) => (
          <GlassCard key={s.label} className="p-4">
            <s.icon className="size-4 text-blue-600 mb-1" />
            <div className="text-xl font-bold">{s.value}</div>
            <div className="text-xs text-muted-foreground">{s.label}</div>
          </GlassCard>
        ))}
      </div>
      <div className="grid md:grid-cols-2 gap-3">
        <GlassCard className="p-5">
          <h4 className="font-bold mb-2 text-green-700">Strengths</h4>
          <ul className="text-sm space-y-1">{p.strengths.map((s) => <li key={s}>✓ {s}</li>)}</ul>
        </GlassCard>
        <GlassCard className="p-5">
          <h4 className="font-bold mb-2 text-red-700">Weaknesses</h4>
          <ul className="text-sm space-y-1">{p.weaknesses.map((s) => <li key={s}>• {s}</li>)}</ul>
        </GlassCard>
      </div>
    </div>
  );
}

function TeacherView() {
  const t = getTeacherInsight();
  return (
    <div className="space-y-6 animate-fade-in">
      <GlassCard className="p-6 bg-gradient-to-br from-emerald-50 to-green-50">
        <div className="flex items-center gap-2 mb-2">
          <GradCap className="size-5 text-emerald-600" />
          <h2 className="text-2xl font-bold">Teacher Insight Panel</h2>
          <PlaceholderBadge />
        </div>
        <p className="text-sm text-muted-foreground">A faculty-grade view of your performance and recommendations.</p>
      </GlassCard>
      <div className="grid sm:grid-cols-3 gap-3">
        <GlassCard className="p-4 text-center">
          <div className="text-3xl font-bold text-emerald-600">{t.studentProgress}%</div>
          <div className="text-xs text-muted-foreground">Student Progress</div>
        </GlassCard>
        <GlassCard className="p-4 text-center">
          <div className="text-3xl font-bold text-blue-600">{t.classAverage}%</div>
          <div className="text-xs text-muted-foreground">Class Average</div>
        </GlassCard>
        <GlassCard className="p-4 text-center">
          <div className="text-3xl font-bold text-amber-600">{t.weakTopics.length}</div>
          <div className="text-xs text-muted-foreground">Weak Topics Identified</div>
        </GlassCard>
      </div>
      <GlassCard className="p-5">
        <h4 className="font-bold mb-3">Subject Performance</h4>
        <div className="space-y-2">
          {t.performance.map((p) => (
            <div key={p.subject}>
              <div className="flex justify-between text-sm mb-1"><span>{p.subject}</span><span className="font-semibold">{p.score}%</span></div>
              <div className="h-2 bg-muted rounded-full overflow-hidden"><div className="h-full bg-gradient-to-r from-emerald-400 to-green-500" style={{ width: `${p.score}%` }} /></div>
            </div>
          ))}
        </div>
      </GlassCard>
      <div className="grid md:grid-cols-2 gap-3">
        <GlassCard className="p-5">
          <h4 className="font-bold mb-2">Assignments</h4>
          <ul className="text-sm space-y-1.5">
            {t.assignments.map((a) => (
              <li key={a.title} className="flex justify-between">
                <span>{a.title}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full ${a.status === "Completed" ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"}`}>{a.status}</span>
              </li>
            ))}
          </ul>
        </GlassCard>
        <GlassCard className="p-5">
          <h4 className="font-bold mb-2">Teacher Recommendations</h4>
          <ul className="text-sm space-y-1.5">
            {t.recommendations.map((r) => <li key={r} className="flex items-start gap-2"><Lightbulb className="size-4 text-amber-500 mt-0.5 shrink-0" />{r}</li>)}
          </ul>
        </GlassCard>
      </div>
    </div>
  );
}

function MentorPage() {
  const [tab, setTab] = useState<Tab>("mentor");
  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent">
              Raman AI Learning System
            </h1>
            <p className="text-sm text-muted-foreground">Your personal AI mentor — guidance, recovery, replays, and your full learning DNA.</p>
          </div>
        </div>

        <QuickActionsBar />

        <div className="flex gap-2 overflow-x-auto lg:overflow-visible lg:flex-wrap pb-1 -mx-1 px-1">
          {TABS.map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 lg:py-2 rounded-xl text-sm font-medium transition border ${active ? "bg-gradient-to-r from-blue-600 to-purple-600 text-white border-transparent shadow-md" : "bg-card border-border hover:bg-muted"}`}
              >
                <t.icon className="size-4" /> {t.label}
                {t.badge && <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${active ? "bg-white/25" : "bg-amber-100 text-amber-700"}`}>{t.badge}</span>}
              </button>
            );
          })}
        </div>

        <div>
          <SectionErrorBoundary label={`mentor:${tab}`}>
            {tab === "mentor" && <MentorView />}
            {tab === "recovery" && <RecoveryView />}
            {tab === "revision" && <RevisionPackView />}
            {tab === "replay" && <ReplayView />}
            {tab === "readiness" && <ReadinessView />}
            {tab === "journey" && <JourneyView />}
            {tab === "dna" && <DNAView />}
            {tab === "motivation" && <MotivationView />}
            {tab === "career" && <CareerView />}
            {tab === "parent" && <ParentView />}
            {tab === "teacher" && <TeacherView />}
          </SectionErrorBoundary>
        </div>
      </div>
    </AppShell>
  );
}
