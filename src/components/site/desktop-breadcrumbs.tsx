import { Link, useMatches } from "@tanstack/react-router";
import { ChevronRight, Home } from "lucide-react";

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
  mentor: "AI Mentor",
  admin: "Admin",
  ai: "AI",
  nova: "Raman Tutor",
  "quiz-studio": "Quiz Studio",
  "flashcards-studio": "Flashcards Studio",
  "mind-maps": "Mind Maps",
  infographics: "Infographics",
  "mock-tests": "Mock Tests",
  "doubt-solver": "Doubt Solver",
  "study-planner": "Study Planner",
  "smart-flashcards": "Smart Cards",
  "quiz-generator": "Quiz Generator",
  tutor: "Tutor",
};

function humanize(seg: string) {
  return LABELS[seg] ?? seg.replace(/[-_]/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
}

export function DesktopBreadcrumbs() {
  const matches = useMatches();
  const last = matches[matches.length - 1];
  const pathname = last?.pathname ?? "/";
  if (pathname === "/") return null;

  const segments = pathname.split("/").filter(Boolean);
  const crumbs: { label: string; to: string }[] = [];
  let acc = "";
  for (const seg of segments) {
    acc += "/" + seg;
    crumbs.push({ label: humanize(seg), to: acc });
  }

  return (
    <nav
      aria-label="Breadcrumb"
      className="hidden lg:flex items-center gap-1 text-xs text-muted-foreground px-1 mb-3"
    >
      <Link to="/" className="flex items-center gap-1 hover:text-foreground transition">
        <Home className="size-3.5" />
      </Link>
      {crumbs.map((c, i) => (
        <span key={c.to} className="flex items-center gap-1">
          <ChevronRight className="size-3 opacity-60" />
          {i === crumbs.length - 1 ? (
            <span className="font-medium text-foreground">{c.label}</span>
          ) : (
            <Link to={c.to} className="hover:text-foreground transition">
              {c.label}
            </Link>
          )}
        </span>
      ))}
    </nav>
  );
}
