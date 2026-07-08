// Classroom workspace shell — persistent left navigation for the
// V3 Classroom. Renders workspace-wide items (Dashboard/Subjects/Library)
// plus the six chapter stages when a chapter is active. Chapter context
// is preserved across stage switches via URL params.

import { Link, useLocation } from "@tanstack/react-router";
import type { ReactNode } from "react";
import {
  LayoutDashboard, BookOpen, Library, Compass, GraduationCap,
  MessagesSquare, PenSquare, Trophy, Repeat, FolderOpen,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type V3Stage =
  | "learn"
  | "understand"
  | "practice"
  | "master"
  | "revise"
  | "resources";

export const V3_STAGES: {
  id: V3Stage;
  label: string;
  icon: any;
  blurb: string;
}[] = [
  { id: "learn",      label: "Learn",      icon: GraduationCap,  blurb: "Notes, reading, visuals" },
  { id: "understand", label: "Understand", icon: MessagesSquare, blurb: "Concepts, doubts, tutor" },
  { id: "practice",   label: "Practice",   icon: PenSquare,      blurb: "Quizzes, PYQs, mocks" },
  { id: "master",     label: "Master",     icon: Trophy,         blurb: "Mastery & readiness" },
  { id: "revise",     label: "Revise",     icon: Repeat,         blurb: "Flashcards & recall" },
  { id: "resources",  label: "Resources",  icon: FolderOpen,     blurb: "Files, mind maps, refs" },
];

// V3 stage → existing internal stage id used by study-hub components.
export const V3_TO_INTERNAL: Record<V3Stage, "learn" | "discuss" | "apply" | "master" | "revise" | "archive"> = {
  learn: "learn",
  understand: "discuss",
  practice: "apply",
  master: "master",
  revise: "revise",
  resources: "archive",
};

type Props = {
  chapter?: { slug: string; label: string; stage: V3Stage } | null;
  children: ReactNode;
};

export function ClassroomShell({ chapter, children }: Props) {
  const { pathname } = useLocation();
  const isDashboard = pathname === "/classroom" || pathname === "/classroom/";
  const isSubjects  = pathname.startsWith("/study-hub");
  const isLibrary   = pathname.startsWith("/library");

  return (
    <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
      <aside className="lg:sticky lg:top-24 self-start rounded-2xl border border-border/60 bg-card/70 backdrop-blur-xl p-2">
        <div className="px-3 pt-3 pb-2 flex items-center gap-2">
          <div className="size-8 grid place-items-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm">
            <Compass className="size-4" />
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Classroom</div>
            <div className="text-sm font-semibold leading-tight">Workspace</div>
          </div>
        </div>

        <NavGroup>
          <NavItem to="/classroom" label="Dashboard" icon={LayoutDashboard} active={isDashboard} />
          <NavItem to="/study-hub" label="Subjects" icon={BookOpen} active={isSubjects} />
          <NavItem to="/library" label="Library" icon={Library} active={isLibrary} />
        </NavGroup>

        <div className="my-2 mx-3 border-t border-border/60" />

        {chapter ? (
          <>
            <div className="px-3 pt-1 pb-2">
              <div className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Current chapter</div>
              <div className="mt-0.5 text-sm font-semibold truncate" title={chapter.label}>
                {chapter.label}
              </div>
            </div>
            <NavGroup>
              {V3_STAGES.map((s) => (
                <StageLink
                  key={s.id}
                  slug={chapter.slug}
                  stage={s.id}
                  label={s.label}
                  icon={s.icon}
                  active={chapter.stage === s.id}
                />
              ))}
            </NavGroup>
          </>
        ) : (
          <div className="px-3 py-3 text-xs text-muted-foreground">
            Open a subject to start a chapter workspace with Learn → Understand → Practice → Master → Revise → Resources.
          </div>
        )}
      </aside>

      <main className="min-w-0">{children}</main>
    </div>
  );
}

function NavGroup({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-0.5 px-1">{children}</div>;
}

function NavItem({
  to, label, icon: Icon, active,
}: { to: string; label: string; icon: any; active: boolean }) {
  return (
    <Link
      to={to}
      className={cn(
        "flex items-center gap-2.5 rounded-xl px-3 h-10 text-sm font-medium transition",
        active
          ? "bg-brand-soft text-brand"
          : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <Icon className="size-[16px]" />
      <span className="truncate">{label}</span>
    </Link>
  );
}

function StageLink({
  slug, stage, label, icon: Icon, active,
}: { slug: string; stage: V3Stage; label: string; icon: any; active: boolean }) {
  return (
    <Link
      to="/classroom/$chapter"
      params={{ chapter: slug }}
      search={{ stage }}
      className={cn(
        "flex items-center gap-2.5 rounded-xl px-3 h-10 text-sm font-medium transition",
        active
          ? "bg-brand-soft text-brand"
          : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <Icon className="size-[16px]" />
      <span className="truncate">{label}</span>
    </Link>
  );
}
