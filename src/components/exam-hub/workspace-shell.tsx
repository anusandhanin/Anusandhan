// V3 Exam Hub workspace shell — persistent left navigation that keeps a
// selected exam active across every exam-related section. Section state
// is carried in the URL as ?section=… so links from Home / Raman /
// Classroom can deep-link into any tab.

import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import {
  LayoutDashboard, Bookmark, Compass, FileText, ScrollText, ListChecks,
  Wand2, Newspaper, FolderOpen, BarChart3, Bell, Users, GraduationCap,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type ExamSection =
  | "dashboard" | "overview" | "eligibility" | "syllabus"
  | "pyqs" | "mocks" | "current-affairs" | "resources"
  | "analytics" | "notifications";

export const EXAM_SECTIONS: { id: ExamSection; label: string; icon: any }[] = [
  { id: "dashboard",       label: "Dashboard",       icon: LayoutDashboard },
  { id: "overview",        label: "Overview",        icon: Compass },
  { id: "eligibility",     label: "Eligibility",     icon: Users },
  { id: "syllabus",        label: "Syllabus",        icon: ListChecks },
  { id: "pyqs",            label: "PYQs",            icon: FileText },
  { id: "mocks",           label: "Mock Tests",      icon: Wand2 },
  { id: "current-affairs", label: "Current Affairs", icon: Newspaper },
  { id: "resources",       label: "Resources",       icon: FolderOpen },
  { id: "analytics",       label: "Analytics",       icon: BarChart3 },
  { id: "notifications",   label: "Notifications",   icon: Bell },
];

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
      <aside className="lg:sticky lg:top-24 self-start rounded-2xl border border-border/60 bg-card/70 backdrop-blur-xl p-2">
        <div className="px-3 pt-3 pb-2 flex items-center gap-2">
          <div className="size-8 grid place-items-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-sm">
            <GraduationCap className="size-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Exam Hub</div>
            <div className="text-sm font-semibold leading-tight truncate" title={examName}>{examName}</div>
          </div>
        </div>

        <NavGroup>
          <PlainNav to="/exam-hub" label="My Exams" icon={Bookmark} />
          <PlainNav to="/exam-hub" label="Explore Exams" icon={ScrollText} />
        </NavGroup>

        <div className="my-2 mx-3 border-t border-border/60" />

        <div className="px-3 pt-1 pb-2">
          <div className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Workspace</div>
          {examSubtitle && (
            <div className="mt-0.5 text-[11px] text-muted-foreground truncate" title={examSubtitle}>
              {examSubtitle}
            </div>
          )}
        </div>

        <NavGroup>
          {EXAM_SECTIONS.map((s) => (
            <SectionLink
              key={s.id}
              examId={examId}
              section={s.id}
              label={s.label}
              icon={s.icon}
              active={section === s.id}
            />
          ))}
        </NavGroup>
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
  examId, section, label, icon: Icon, active,
}: { examId: string; section: ExamSection; label: string; icon: any; active: boolean }) {
  return (
    <Link
      to="/exam-hub/$examId"
      params={{ examId }}
      search={{ section }}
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
