// Slice 6 — Smart contextual breadcrumbs.
// Enhances plain path breadcrumbs by injecting workspace context
// (current exam, chapter) as clickable chips, so navigation between
// Dashboard → Classroom → Raman → Exam Hub always shows the user
// what they're working on and gives them one-click jumps.

import { Link, useMatches } from "@tanstack/react-router";
import { ChevronRight, Home, GraduationCap, BookOpen } from "lucide-react";
import { useExamContext } from "@/contexts/exam-context";
import { getLastChapter } from "@/lib/classroom-context";
import { useMemo } from "react";

const LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  profile: "Profile",
  quizzes: "Quizzes",
  flashcards: "Flashcards",
  notes: "Notes",
  bookmarks: "Bookmarks",
  achievements: "Achievements",
  badges: "Badges",
  certificates: "Certificates",
  leaderboard: "Leaderboard",
  analytics: "Analytics",
  compete: "Compete",
  challenges: "Challenges",
  gamification: "Rewards",
  mentor: "Mentor",
  raman: "Raman",
  tutor: "Tutor",
  planner: "Planner",
  memory: "Memory",
  uploads: "Uploads",
  history: "History",
  insights: "Insights",
  classroom: "Classroom",
  "exam-studio": "Exam Hub",
  "exam-hub": "Exam Hub",
  admin: "Admin",
  ai: "AI",
  nova: "Raman Tutor",
  "doubt-solver": "Ask Raman",
  "ask-raman": "Ask Raman",
  "study-planner": "Study Planner",
  "smart-flashcards": "Smart Cards",
  "quiz-generator": "Quiz Generator",
  library: "Library",
  pyqs: "PYQs",
  revision: "Revision",
};

function humanize(seg: string) {
  return LABELS[seg] ?? seg.replace(/[-_]/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
}

export function DesktopBreadcrumbs() {
  const matches = useMatches();
  const last = matches[matches.length - 1];
  const pathname = last?.pathname ?? "/";
  const exam = useExamContext();
  const chapter = useMemo(() => {
    try { return getLastChapter(); } catch { return null; }
  }, [pathname]);

  if (pathname === "/") return null;

  const segments = pathname.split("/").filter(Boolean);
  const crumbs: { label: string; to: string }[] = [];
  let acc = "";
  for (const seg of segments) {
    acc += "/" + seg;
    crumbs.push({ label: humanize(seg), to: acc });
  }

  const primary = exam.currentPrimaryExam;
  const showExamChip = !!primary && !segments.includes("exam-studio") && !segments.includes("exam-hub");
  const showChapterChip = !!chapter?.label && !pathname.includes(`/classroom/${chapter.slug}`);

  return (
    <nav
      aria-label="Breadcrumb"
      className="hidden lg:flex items-center gap-1.5 text-xs text-muted-foreground px-1 mb-3 flex-wrap"
    >
      <Link
        to="/"
        className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-muted/60 hover:text-foreground transition"
      >
        <Home className="size-3.5" />
      </Link>
      {crumbs.map((c, i) => (
        <span key={c.to} className="flex items-center gap-1">
          <ChevronRight className="size-3 opacity-60" />
          {i === crumbs.length - 1 ? (
            <span className="font-semibold text-foreground">{c.label}</span>
          ) : (
            <Link to={c.to} className="rounded-md px-1.5 py-0.5 hover:bg-muted/60 hover:text-foreground transition">
              {c.label}
            </Link>
          )}
        </span>
      ))}

      {/* Contextual chips — always jump-able */}
      {(showExamChip || showChapterChip) && (
        <span className="mx-1 h-3 w-px bg-border/70" aria-hidden />
      )}
      {showExamChip && primary ? (
        <Link
          to="/exam-studio/$exam"
          params={{ exam: exam.examSlug ?? String(primary.id) } as any}
          className="inline-flex items-center gap-1 rounded-full bg-violet-500/10 px-2 py-0.5 text-[11px] font-semibold text-violet-700 dark:text-violet-300 hover:bg-violet-500/20 transition"
        >
          <GraduationCap className="size-3" /> {primary.shortName ?? primary.name}
        </Link>
      ) : null}
      {showChapterChip && chapter ? (
        <Link
          to="/classroom/$chapter"
          params={{ chapter: chapter.slug } as any}
          className="inline-flex items-center gap-1 rounded-full bg-muted/70 px-2 py-0.5 text-[11px] font-semibold text-foreground/80 hover:bg-muted transition"
        >
          <BookOpen className="size-3" /> {chapter.label}
        </Link>
      ) : null}
    </nav>
  );
}
