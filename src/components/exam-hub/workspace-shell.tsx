// V3 Exam Hub workspace shell — persistent left navigation grouped by
// intent (Overview / Prepare / Intelligence / Plan / Manage) that keeps a
// selected exam active across every exam-related section. Section state
// is carried in the URL as ?section=… so links from Home / Raman /
// Classroom can deep-link into any tab.

import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import {
  LayoutDashboard, Bookmark, Compass, FileText, ScrollText, ListChecks,
  Wand2, Newspaper, FolderOpen, BarChart3, Bell, Users, GraduationCap,
  CalendarDays, Clock, TrendingUp, Briefcase, Route as RouteIcon,
  Sparkles, CalendarClock, Star,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type ExamSection =
  | "dashboard" | "overview" | "eligibility" | "syllabus"
  | "pyqs" | "mocks" | "current-affairs" | "resources"
  | "analytics" | "notifications"
  | "upcoming" | "calendar" | "timeline"
  | "cutoffs" | "vacancies" | "roadmap" | "insights" | "bookmarks";

type SectionMeta = { id: ExamSection; label: string; icon: any; hero?: boolean };
type NavGroupMeta = { label: string; items: SectionMeta[] };

export const EXAM_NAV_GROUPS: NavGroupMeta[] = [
  {
    label: "Mock Tests",
    items: [
      { id: "mocks",         label: "Mock Tests",      icon: Wand2, hero: true },
      { id: "pyqs",          label: "PYQs",            icon: FileText },
    ],
  },
  {
    label: "Overview",
    items: [
      { id: "dashboard",     label: "Dashboard",       icon: LayoutDashboard },
      { id: "overview",      label: "Overview",        icon: Compass },
      { id: "eligibility",   label: "Eligibility",     icon: Users },
    ],
  },
  {
    label: "Prepare",
    items: [
      { id: "syllabus",      label: "Syllabus",        icon: ListChecks },
      { id: "current-affairs", label: "Current Affairs", icon: Newspaper },
      { id: "resources",     label: "Resources",       icon: FolderOpen },
    ],
  },
  {
    label: "Intelligence",
    items: [
      { id: "cutoffs",       label: "Cutoff Analysis", icon: TrendingUp },
      { id: "vacancies",     label: "Vacancy Trends",  icon: Briefcase },
      { id: "insights",      label: "AI Insights",     icon: Sparkles },
      { id: "analytics",     label: "Analytics",       icon: BarChart3 },
    ],
  },
  {
    label: "Plan",
    items: [
      { id: "upcoming",      label: "Upcoming Exams",  icon: Clock },
      { id: "calendar",      label: "Calendar",        icon: CalendarDays },
      { id: "timeline",      label: "Timeline",        icon: CalendarClock },
      { id: "roadmap",       label: "Study Roadmap",   icon: RouteIcon },
    ],
  },
  {
    label: "Manage",
    items: [
      { id: "notifications", label: "Notifications",   icon: Bell },
      { id: "bookmarks",     label: "Bookmarks",       icon: Bookmark },
    ],
  },
];

export const EXAM_SECTIONS: SectionMeta[] = EXAM_NAV_GROUPS.flatMap((g) => g.items);

const EXAM_SECTION_IDS = EXAM_SECTIONS.map((s) => s.id);
export const isExamSection = (x: unknown): x is ExamSection =>
  typeof x === "string" && (EXAM_SECTION_IDS as string[]).includes(x);

type Props = {
  examId: string;
  examName: string;
  examSubtitle?: string;
  section: ExamSection;
  children: ReactNode;
};

export function ExamHubShell({ examId, examName, examSubtitle, section, children }: Props) {
  return (
    <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
      <aside className="lg:sticky lg:top-24 self-start rounded-2xl border border-border/60 bg-card/70 backdrop-blur-xl p-2 max-h-[calc(100dvh-6rem)] overflow-y-auto">
        <div className="px-3 pt-3 pb-2 flex items-center gap-2">
          <div className="size-8 grid place-items-center rounded-lg bg-foreground text-background shrink-0">
            <GraduationCap className="size-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Exam Hub</div>
            <div className="text-sm font-semibold leading-tight truncate" title={examName}>{examName}</div>
          </div>
        </div>

        <NavGroup>
          <PlainNav to="/exam-hub" label="All exams" icon={ScrollText} />
        </NavGroup>

        <div className="my-2 mx-3 border-t border-border/60" />

        {examSubtitle && (
          <div className="px-3 pt-1 pb-2">
            <div className="text-[11px] text-muted-foreground truncate" title={examSubtitle}>
              {examSubtitle}
            </div>
          </div>
        )}

        {EXAM_NAV_GROUPS.map((group) => (
          <div key={group.label} className="mt-2">
            <div className="px-4 pb-1 text-[10px] uppercase tracking-widest font-bold text-muted-foreground/70">
              {group.label}
            </div>
            <NavGroup>
              {group.items.map((s) => (
                <SectionLink
                  key={s.id}
                  examId={examId}
                  section={s.id}
                  label={s.label}
                  icon={s.icon}
                  hero={s.hero}
                  active={section === s.id}
                />
              ))}
            </NavGroup>
          </div>
        ))}
      </aside>

      <main className="min-w-0">{children}</main>
    </div>
  );
}

function NavGroup({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-0.5 px-1">{children}</div>;
}

function PlainNav({ to, label, icon: Icon }: { to: string; label: string; icon: any }) {
  return (
    <Link
      to={to}
      className="flex items-center gap-2.5 rounded-xl px-3 h-10 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition"
    >
      <Icon className="size-[16px]" />
      <span className="truncate">{label}</span>
    </Link>
  );
}

function SectionLink({
  examId, section, label, icon: Icon, active, hero,
}: { examId: string; section: ExamSection; label: string; icon: any; active: boolean; hero?: boolean }) {
  return (
    <Link
      to="/exam-hub/$examId"
      params={{ examId }}
      search={{ section }}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-2.5 rounded-xl px-3 h-9 text-sm font-medium transition",
        hero && !active && "bg-amber-500/10 text-foreground hover:bg-amber-500/15",
        active
          ? "bg-brand-soft text-brand"
          : !hero && "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <Icon className="size-[16px]" />
      <span className="truncate flex-1">{label}</span>
      {hero && <Star className="size-3.5 text-amber-500 fill-amber-500 shrink-0" aria-hidden />}
    </Link>
  );
}
