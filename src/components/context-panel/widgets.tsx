import { Link } from "@tanstack/react-router";
import {
  Sparkles, Bell, CalendarClock, Flame, Zap, Search, MessageCircle,
  BookOpen, Target, StickyNote, Trophy, ClipboardList, Timer,
  BarChart3, ListChecks, FileText, Lightbulb, GraduationCap, History,
} from "lucide-react";
import { ContextWidget } from "./context-widget";
import { useAuth } from "@/lib/auth";
import { useSelectedExam } from "@/lib/exam-context";

/* ─────────────────────────────────────────────────────────────────
   Global widgets — appear at the top of every context panel.
   These are intentionally lightweight placeholders that read from
   existing app state (auth, selected exam) and link into the real
   features. Widget expansion happens in follow-up slices.
   ───────────────────────────────────────────────────────────────── */

export function RamanAssistantWidget() {
  return (
    <ContextWidget id="global.raman" title="Raman Assistant" icon={Sparkles} badge="AI">
      <p className="mb-2 text-foreground/80">Ask Raman anything about your syllabus, weak topics, or today's plan.</p>
      <Link
        to="/raman"
        className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-2.5 py-1.5 text-[11px] font-semibold text-brand-foreground hover:bg-brand/90 transition"
      >
        <MessageCircle className="size-3.5" /> Open Raman
      </Link>
    </ContextWidget>
  );
}

export function QuickSearchWidget() {
  return (
    <ContextWidget id="global.search" title="Quick Search" icon={Search} defaultOpen={false}>
      <p>Press <kbd className="rounded bg-muted px-1 py-0.5 text-[10px] font-mono">Ctrl K</kbd> anywhere to search topics, notes, and PYQs.</p>
    </ContextWidget>
  );
}

export function NotificationsWidget() {
  return (
    <ContextWidget id="global.notifications" title="Notifications" icon={Bell} isEmpty emptyHint="You're all caught up. New updates land here.">
      {null}
    </ContextWidget>
  );
}

export function UpcomingDeadlinesWidget() {
  return (
    <ContextWidget id="global.deadlines" title="Upcoming Deadlines" icon={CalendarClock} isEmpty emptyHint="No deadlines soon. Add an exam in Exam Hub to track key dates.">
      {null}
    </ContextWidget>
  );
}

export function StudyStreakWidget() {
  const { user } = useAuth();
  return (
    <ContextWidget id="global.streak" title="Study Streak" icon={Flame}>
      <p className="text-foreground/80">
        {user ? "Keep your streak alive — complete today's mission." : "Sign in to start a streak."}
      </p>
      <Link to="/dashboard" className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-brand hover:underline">
        View mission →
      </Link>
    </ContextWidget>
  );
}

export function QuickActionsWidget() {
  return (
    <ContextWidget id="global.quick" title="Quick Actions" icon={Zap}>
      <div className="grid grid-cols-2 gap-1.5">
        <QuickLink to="/notes/workspace" icon={StickyNote} label="New Note" />
        <QuickLink to="/quizzes" icon={ListChecks} label="Quiz" />
        <QuickLink to="/ai/tutor" icon={MessageCircle} label="Ask Tutor" />
        <QuickLink to="/planner" icon={CalendarClock} label="Planner" />
      </div>
    </ContextWidget>
  );
}

function QuickLink({ to, icon: Icon, label }: { to: string; icon: typeof Zap; label: string }) {
  return (
    <Link
      to={to}
      className="flex items-center gap-1.5 rounded-lg border border-border/60 bg-background/60 px-2 py-1.5 text-[11px] font-medium text-foreground/90 hover:bg-muted transition"
    >
      <Icon className="size-3.5 text-muted-foreground" /> {label}
    </Link>
  );
}

export function RecentActivityWidget() {
  return (
    <ContextWidget id="global.recent" title="Recent Activity" icon={History} defaultOpen={false} isEmpty emptyHint="Your recent sessions, notes, and quizzes will appear here.">
      {null}
    </ContextWidget>
  );
}

/* ─────────────────────────────────────────────────────────────────
   Page-scoped widgets — cheap placeholders with intelligent hints.
   Wire real data in follow-up slices.
   ───────────────────────────────────────────────────────────────── */

export function TodayAiCoachWidget() {
  return (
    <ContextWidget id="dash.coach" title="Today's AI Coach" icon={Lightbulb} badge="AI">
      <p className="text-foreground/80">Focus on your weakest chapter for 25 minutes, then attempt 10 PYQs.</p>
    </ContextWidget>
  );
}

export function DailyMissionWidget() {
  return (
    <ContextWidget id="dash.mission" title="Daily Mission" icon={Target}>
      <Link to="/dashboard" className="text-[11px] font-semibold text-brand hover:underline">Open today's mission →</Link>
    </ContextWidget>
  );
}

export function QuickNotesWidget() {
  return (
    <ContextWidget id="dash.notes" title="Quick Notes" icon={StickyNote} defaultOpen={false}>
      <Link to="/notes" className="text-[11px] font-semibold text-brand hover:underline">Open Notes →</Link>
    </ContextWidget>
  );
}

export function ContinueLastSessionWidget() {
  return (
    <ContextWidget id="dash.continue" title="Continue Last Session" icon={BookOpen}>
      <Link to="/classroom" className="text-[11px] font-semibold text-brand hover:underline">Resume in Classroom →</Link>
    </ContextWidget>
  );
}

export function RecentAchievementsWidget() {
  return (
    <ContextWidget id="dash.achievements" title="Recent Achievements" icon={Trophy} isEmpty emptyHint="Complete missions to unlock badges." defaultOpen={false}>{null}</ContextWidget>
  );
}

/* Classroom */
export function CurrentSubjectWidget() {
  return (
    <ContextWidget id="cls.subject" title="Current Subject" icon={GraduationCap}>
      <p className="text-foreground/80">Pick a chapter to see AI tips, weak topics, and revision items here.</p>
    </ContextWidget>
  );
}
export function WeakTopicsWidget() {
  return <ContextWidget id="cls.weak" title="Weak Topics" icon={BarChart3} isEmpty emptyHint="Attempt a quiz to reveal your weak topics.">{null}</ContextWidget>;
}
export function RevisionDueWidget() {
  return <ContextWidget id="cls.revision" title="Revision Due" icon={Timer} isEmpty emptyHint="Add flashcards to activate spaced revision.">{null}</ContextWidget>;
}
export function FlashcardsDueWidget() {
  return <ContextWidget id="cls.flash" title="Flashcards Due" icon={ClipboardList} isEmpty emptyHint="No cards due today.">{null}</ContextWidget>;
}
export function AiTutorTipsWidget() {
  return <ContextWidget id="cls.tips" title="Tutor Tips" icon={Lightbulb} badge="Raman"><p>Ask Raman to explain any concept in this chapter.</p></ContextWidget>;
}

/* Exam Hub */
export function ApplicationsClosingWidget() {
  return <ContextWidget id="exam.apps" title="Applications Closing Soon" icon={CalendarClock} isEmpty emptyHint="No forms closing this week.">{null}</ContextWidget>;
}
export function CountdownTimerWidget() {
  const { exam } = useSelectedExam();
  return (
    <ContextWidget id="exam.countdown" title="Countdown Timer" icon={Timer}>
      <p className="text-foreground/80">{exam ? `Preparing for ${exam.name}. Set your target date to see a live countdown.` : "Select an exam to start a countdown."}</p>
    </ContextWidget>
  );
}
export function SyllabusProgressWidget() {
  return <ContextWidget id="exam.syllabus" title="Syllabus Progress" icon={ListChecks} isEmpty emptyHint="Complete chapters in Classroom to fill this bar.">{null}</ContextWidget>;
}
export function AiExamInsightsWidget() {
  return <ContextWidget id="exam.insights" title="AI Exam Insights" icon={Sparkles} badge="AI"><p>Trends and patterns from previous years will appear here.</p></ContextWidget>;
}

/* Raman */
export function SuggestedQuestionsWidget() {
  return <ContextWidget id="raman.qs" title="Suggested Questions" icon={Lightbulb} badge="AI"><p>Try: "Summarize today's lesson", "Give me 5 PYQs on this topic".</p></ContextWidget>;
}
export function ConversationMemoryWidget() {
  return <ContextWidget id="raman.mem" title="Conversation Memory" icon={History} defaultOpen={false} isEmpty emptyHint="Raman remembers your recent context. Start chatting to build it.">{null}</ContextWidget>;
}
export function LearningContextWidget() {
  const { exam } = useSelectedExam();
  return (
    <ContextWidget id="raman.ctx" title="Learning Context" icon={BookOpen}>
      <p className="text-foreground/80">{exam ? `Exam: ${exam.name}` : "No exam selected"}</p>
    </ContextWidget>
  );
}

/* Notes */
export function NoteOutlineWidget() {
  return <ContextWidget id="notes.outline" title="Outline" icon={ListChecks} isEmpty emptyHint="Open a note to see its outline here.">{null}</ContextWidget>;
}
export function NoteAiSummaryWidget() {
  return <ContextWidget id="notes.summary" title="AI Summary" icon={Sparkles} badge="AI" isEmpty emptyHint="Generate an AI summary from a note.">{null}</ContextWidget>;
}

/* Analytics */
export function ReadinessWidget() {
  return <ContextWidget id="an.ready" title="Readiness" icon={BarChart3}><p>Your exam readiness score updates as you practise.</p></ContextWidget>;
}
export function SuggestedNextActionWidget() {
  return <ContextWidget id="an.next" title="Suggested Next Action" icon={Lightbulb} badge="AI"><p>Attempt a full-length mock this weekend to calibrate your prep.</p></ContextWidget>;
}

/* Mock Tests */
export function LiveStatisticsWidget() {
  return <ContextWidget id="mock.live" title="Live Statistics" icon={BarChart3}><p>Attempted, correct, accuracy update in real time during tests.</p></ContextWidget>;
}
export function PerformancePredictionWidget() {
  return <ContextWidget id="mock.predict" title="Performance Prediction" icon={Sparkles} badge="AI"><p>Raman predicts your score after 5+ attempts.</p></ContextWidget>;
}

/* Fallback filler used when a page has no page-specific widgets */
export function SmartSuggestionsWidget() {
  return (
    <ContextWidget id="dash.suggestions" title="Smart Suggestions" icon={Sparkles} badge="AI">
      <p>Raman surfaces personalised suggestions here as you learn.</p>
    </ContextWidget>
  );
}

export const IconRef = { FileText };
