// Classroom workspace shell — persistent left navigation for the
// V3 Classroom. Compact Linear/Notion-style rail with expandable
// groups. Only Dashboard / Subjects / Reader / Tools / Planner are
// pinned; everything else lives inside collapsible groups. Routes
// are unchanged from previous revisions.

import { Link, useLocation } from "@tanstack/react-router";
import { memo, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  LayoutDashboard, BookOpen, Library, Compass, GraduationCap,
  MessagesSquare, PenSquare, Trophy, Repeat, FolderOpen,
  FileText, NotebookPen, Layers, Target, Brain, Sparkles, PanelLeftClose,
  PanelLeftOpen, ChevronRight, CalendarDays, Wrench, BookMarked,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Tooltip, TooltipContent, TooltipProvider, TooltipTrigger,
} from "@/components/ui/tooltip";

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

const COLLAPSE_KEY = "anusandhan.classroom.sidebar.collapsed.v1";
const GROUPS_KEY   = "anusandhan.classroom.sidebar.groups.v1";

type ToolItem = { to: string; label: string; icon: any; match?: string };
const TOOLS: ToolItem[] = [
  { to: "/notes/workspace",    label: "Notes",       icon: NotebookPen, match: "/notes" },
  { to: "/ai/flashcards",      label: "Flashcards",  icon: Layers,      match: "/flashcards" },
  { to: "/ai/quiz",            label: "Quizzes",     icon: Target,      match: "/quiz" },
  { to: "/ai/mindmap",         label: "Mind Maps",   icon: Brain,       match: "/mindmap" },
  { to: "/ai/infographics",    label: "Infographics",icon: Sparkles,    match: "/infographics" },
  { to: "/ask-raman",          label: "Ask Raman",   icon: MessagesSquare, match: "/ask-raman" },
];

export function ClassroomShell({ chapter, children }: Props) {
  const { pathname } = useLocation();
  const isDashboard = pathname === "/classroom" || pathname === "/classroom/";
  const isSubjects  = pathname.startsWith("/study-hub");
  const isReader    = pathname.startsWith("/classroom/features/pdf") || pathname.startsWith("/pdf");
  const isPlanner   = pathname.startsWith("/planner") || pathname.startsWith("/ai/study-planner");
  const isLibrary   = pathname.startsWith("/library");
  const isToolActive = TOOLS.some((t) => pathname.startsWith(t.match ?? t.to));

  const [collapsed, setCollapsed] = useState<boolean>(false);
  const [hovered, setHovered] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    tools: true,
    chapter: true,
  });

  useEffect(() => {
    try {
      const c = localStorage.getItem(COLLAPSE_KEY);
      if (c) setCollapsed(c === "1");
      const g = localStorage.getItem(GROUPS_KEY);
      if (g) setOpenGroups((prev) => ({ ...prev, ...JSON.parse(g) }));
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem(COLLAPSE_KEY, collapsed ? "1" : "0"); } catch {}
  }, [collapsed]);
  useEffect(() => {
    try { localStorage.setItem(GROUPS_KEY, JSON.stringify(openGroups)); } catch {}
  }, [openGroups]);

  // Auto-open Tools group if a tool route is active.
  useEffect(() => {
    if (isToolActive) setOpenGroups((p) => ({ ...p, tools: true }));
  }, [isToolActive]);

  // Effective width: collapsed + not hovered => rail. Hovered => overlay expand.
  const showLabels = !collapsed || hovered;
  const railWidth  = collapsed ? "lg:w-[64px]" : "lg:w-[248px]";

  const toggleGroup = useCallback((key: string) =>
    setOpenGroups((p) => ({ ...p, [key]: !p[key] })), []);
  const toggleTools = useCallback(() => toggleGroup("tools"), [toggleGroup]);
  const toggleChapter = useCallback(() => toggleGroup("chapter"), [toggleGroup]);
  const toggleCollapsed = useCallback(() => { setCollapsed((c) => !c); setHovered(false); }, []);
  const expandFromCollapsed = useCallback(() => setCollapsed(false), []);
  const onMouseEnter = useCallback(() => { if (collapsed) setHovered(true); }, [collapsed]);
  const onMouseLeave = useCallback(() => setHovered(false), []);

  return (
    <TooltipProvider delayDuration={120}>
      <div className={cn("grid gap-6 transition-[grid-template-columns] duration-300",
        collapsed ? "lg:grid-cols-[64px_1fr]" : "lg:grid-cols-[248px_1fr]",
      )}>
        <aside
          onMouseEnter={() => collapsed && setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          className={cn(
            "relative lg:sticky lg:top-24 self-start rounded-2xl border border-border/60 bg-card/80 backdrop-blur-xl",
            "transition-[width,box-shadow] duration-300 ease-out",
            railWidth,
            hovered && collapsed && "lg:w-[248px] lg:shadow-xl lg:z-30",
          )}
        >
          {/* Header */}
          <div className={cn("flex items-center gap-2 px-2.5 pt-3 pb-2",
            !showLabels && "justify-center px-2")}>
            <div className="size-8 shrink-0 grid place-items-center rounded-lg bg-muted text-foreground border border-border/60">
              <Compass className="size-4" />
            </div>
            {showLabels && (
              <div className="min-w-0 flex-1">
                <div className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Classroom</div>
                <div className="text-sm font-semibold leading-tight truncate">Workspace</div>
              </div>
            )}
            {showLabels && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => { setCollapsed((c) => !c); setHovered(false); }}
                    aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                    className="ml-auto size-7 grid place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition"
                  >
                    {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right">{collapsed ? "Expand" : "Collapse"}</TooltipContent>
              </Tooltip>
            )}
          </div>

          <div className="px-1.5 pb-2">
            {/* Primary items */}
            <NavGroup>
              <RailItem to="/classroom"                 label="Dashboard" icon={LayoutDashboard} active={isDashboard} showLabel={showLabels} />
              <RailItem to="/study-hub"                 label="Subjects"  icon={BookOpen}        active={isSubjects}  showLabel={showLabels} />
              <RailItem to="/classroom/features/pdf"    label="Reader"    icon={BookMarked}      active={isReader}    showLabel={showLabels} />

              {/* Tools — expandable */}
              <GroupToggle
                icon={Wrench}
                label="Tools"
                open={openGroups.tools}
                onToggle={() => toggleGroup("tools")}
                active={isToolActive}
                showLabel={showLabels}
              />
              {openGroups.tools && showLabels && (
                <div className="mt-0.5 mb-1 ml-3 pl-3 border-l border-border/50 flex flex-col gap-0.5">
                  {TOOLS.map((t) => (
                    <RailItem
                      key={t.to}
                      to={t.to}
                      label={t.label}
                      icon={t.icon}
                      active={pathname.startsWith(t.match ?? t.to)}
                      showLabel
                      dense
                    />
                  ))}
                </div>
              )}

              <RailItem to="/planner" label="Planner" icon={CalendarDays} active={isPlanner} showLabel={showLabels} />
            </NavGroup>

            <div className="my-2 mx-2 border-t border-border/60" />

            {/* Chapter — expandable, only when active */}
            {chapter ? (
              <>
                <GroupToggle
                  icon={GraduationCap}
                  label="Chapter"
                  hint={chapter.label}
                  open={openGroups.chapter}
                  onToggle={() => toggleGroup("chapter")}
                  active
                  showLabel={showLabels}
                />
                {openGroups.chapter && (
                  <div className={cn("mt-0.5 mb-1 flex flex-col gap-0.5",
                    showLabels ? "ml-3 pl-3 border-l border-border/50" : "")}>
                    {V3_STAGES.map((s) => (
                      <StageLink
                        key={s.id}
                        slug={chapter.slug}
                        stage={s.id}
                        label={s.label}
                        icon={s.icon}
                        active={chapter.stage === s.id}
                        showLabel={showLabels}
                      />
                    ))}
                  </div>
                )}
              </>
            ) : showLabels ? (
              <div className="px-3 py-2 text-[11px] text-muted-foreground leading-snug">
                Open a subject to unlock chapter stages.
              </div>
            ) : null}

            <div className="my-2 mx-2 border-t border-border/60" />

            <NavGroup>
              <RailItem to="/library" label="Library" icon={Library} active={isLibrary} showLabel={showLabels} />
            </NavGroup>
          </div>

          {/* Collapsed-state expand handle at bottom */}
          {collapsed && !hovered && (
            <div className="hidden lg:flex justify-center pb-2">
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                aria-label="Expand sidebar"
                className="size-7 grid place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition"
              >
                <PanelLeftOpen className="size-4" />
              </button>
            </div>
          )}
        </aside>

        <main className="min-w-0">{children}</main>
      </div>
    </TooltipProvider>
  );
}

function NavGroup({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-0.5">{children}</div>;
}

function RailItem({
  to, label, icon: Icon, active, showLabel, dense,
}: {
  to: string; label: string; icon: any; active: boolean;
  showLabel: boolean; dense?: boolean;
}) {
  const inner = (
    <Link
      to={to}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex items-center rounded-lg text-sm font-medium transition-all duration-200",
        dense ? "h-8 gap-2 px-2 text-[13px]" : "h-9 gap-2.5 px-2.5",
        showLabel ? "" : "justify-center",
        active
          ? "bg-brand-soft text-brand"
          : "text-muted-foreground hover:bg-muted hover:text-foreground hover:translate-x-[1px]",
      )}
    >
      {active && !dense && (
        <span aria-hidden className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r-full bg-brand" />
      )}
      <Icon className={cn(dense ? "size-[14px]" : "size-[16px]", "shrink-0", active && "text-brand")} />
      {showLabel && <span className="truncate">{label}</span>}
    </Link>
  );

  if (!showLabel) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{inner}</TooltipTrigger>
        <TooltipContent side="right">{label}</TooltipContent>
      </Tooltip>
    );
  }
  return inner;
}

function GroupToggle({
  icon: Icon, label, hint, open, onToggle, active, showLabel,
}: {
  icon: any; label: string; hint?: string; open: boolean;
  onToggle: () => void; active?: boolean; showLabel: boolean;
}) {
  const btn = (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className={cn(
        "group relative w-full flex items-center rounded-lg text-sm font-medium transition-all duration-200",
        "h-9 gap-2.5 px-2.5",
        showLabel ? "" : "justify-center",
        active
          ? "text-foreground"
          : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <Icon className={cn("size-[16px] shrink-0", active && "text-brand")} />
      {showLabel && (
        <>
          <span className="truncate">{label}</span>
          {hint && (
            <span className="ml-1 text-[11px] font-normal text-muted-foreground truncate">
              · {hint}
            </span>
          )}
          <ChevronRight
            className={cn(
              "ml-auto size-3.5 text-muted-foreground transition-transform duration-200",
              open && "rotate-90",
            )}
          />
        </>
      )}
    </button>
  );
  if (!showLabel) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{btn}</TooltipTrigger>
        <TooltipContent side="right">{label}</TooltipContent>
      </Tooltip>
    );
  }
  return btn;
}

function StageLink({
  slug, stage, label, icon: Icon, active, showLabel,
}: {
  slug: string; stage: V3Stage; label: string; icon: any;
  active: boolean; showLabel: boolean;
}) {
  const link = (
    <Link
      to="/classroom/$chapter"
      params={{ chapter: slug }}
      search={{ stage }}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center rounded-lg text-[13px] font-medium transition-all duration-200",
        "h-8 gap-2 px-2",
        showLabel ? "" : "justify-center",
        active
          ? "bg-brand-soft text-brand"
          : "text-muted-foreground hover:bg-muted hover:text-foreground hover:translate-x-[1px]",
      )}
    >
      <Icon className={cn("size-[14px] shrink-0", active && "text-brand")} />
      {showLabel && <span className="truncate">{label}</span>}
    </Link>
  );
  if (!showLabel) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{link}</TooltipTrigger>
        <TooltipContent side="right">{label}</TooltipContent>
      </Tooltip>
    );
  }
  return link;
}

// Unused import guard (kept for future feature parity).
export const __KEEP_ICONS__ = { FileText };
