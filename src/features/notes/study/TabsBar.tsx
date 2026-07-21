import { motion, useReducedMotion } from "framer-motion";
import {
  BookOpen, FileText, HelpCircle, History, ImageIcon, Layers, Network,
  Radar, Sparkles, Target,
} from "lucide-react";
import type { StudyTabId } from "./types";

export const TABS: {
  id: StudyTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  short?: string;
}[] = [
  { id: "overview",    label: "Overview",         icon: FileText,   short: "Overview" },
  { id: "reading",     label: "Detailed Reading", icon: BookOpen,   short: "Read" },
  { id: "revision",    label: "Revision",         icon: Radar,      short: "Revise" },
  { id: "flashcards",  label: "Flashcards",       icon: Layers,     short: "Cards" },
  { id: "quiz",        label: "Quiz",             icon: HelpCircle, short: "Quiz" },
  { id: "mindmap",     label: "Mind Map",         icon: Network,    short: "Map" },
  { id: "infographic", label: "Infographic",      icon: ImageIcon,  short: "Info" },
  { id: "practice",    label: "Practice",         icon: Target,     short: "Practice" },
  { id: "raman",       label: "Ask Raman",        icon: Sparkles,   short: "Raman" },
  { id: "history",     label: "History",          icon: History,    short: "History" },
];

export function TabsBar({
  active, onChange,
}: {
  active: StudyTabId;
  onChange: (id: StudyTabId) => void;
}) {
  const reduce = useReducedMotion();
  return (
    <div className="sticky top-0 z-20 -mx-4 px-4 py-2.5 bg-canvas-bg/85 backdrop-blur border-b border-canvas-line/50">
      <nav
        role="tablist"
        aria-label="Study workspace tabs"
        className="flex items-center gap-1 overflow-x-auto scrollbar-none"
      >
        {TABS.map((t) => {
          const isActive = t.id === active;
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(t.id)}
              className={`relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors ${
                isActive
                  ? "text-canvas-ink"
                  : "text-canvas-ink/55 hover:text-canvas-ink hover:bg-white/60"
              }`}
            >
              {isActive ? (
                <motion.span
                  layoutId="study-tab-pill"
                  className="absolute inset-0 rounded-full bg-white ring-1 ring-canvas-line/60 shadow-[0_4px_12px_-6px_rgba(15,23,42,0.15)]"
                  transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 320, damping: 30 }}
                  aria-hidden
                />
              ) : null}
              <Icon className="relative size-3.5" aria-hidden />
              <span className="relative">{t.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export function MobileTabBar({
  active, onChange,
}: {
  active: StudyTabId;
  onChange: (id: StudyTabId) => void;
}) {
  const primary: StudyTabId[] = ["overview", "reading", "revision", "raman"];
  return (
    <nav
      aria-label="Study tabs"
      className="lg:hidden fixed bottom-3 left-3 right-3 z-30 rounded-2xl bg-white/95 backdrop-blur border border-canvas-line/60 shadow-[0_20px_40px_-20px_rgba(15,23,42,0.35)] p-1.5 flex items-center justify-around"
    >
      {primary.map((id) => {
        const t = TABS.find((x) => x.id === id)!;
        const Icon = t.icon;
        const isActive = active === id;
        return (
          <button
            key={id}
            aria-label={t.label}
            onClick={() => onChange(id)}
            className={`flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 transition-colors ${
              isActive ? "bg-emerald-50 text-emerald-700" : "text-canvas-ink/60 hover:text-canvas-ink"
            }`}
          >
            <Icon className="size-4" aria-hidden />
            <span className="text-[10px] font-medium">{t.short ?? t.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
