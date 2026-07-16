/**
 * SmartShortcuts — categorized quick actions.
 *
 * Replaces the flat 10–12 chip row with grouped, consistently sized
 * cards. On mobile the strip is horizontally scrollable so it never
 * wraps into multiple cluttered rows.
 */
import { Link } from "@tanstack/react-router";
import {
  MessageSquare, StickyNote, Layers, HelpCircle,
  Network, Image as ImageIcon, CalendarRange, Bookmark, Download,
  ClipboardList, type LucideIcon,
} from "lucide-react";

type Shortcut = { to: string; label: string; icon: LucideIcon; badge?: string };
type Group = { title: string; items: Shortcut[] };

const GROUPS: Group[] = [
  {
    title: "Study",
    items: [
      { to: "/raman/tutor", label: "Ask Raman", icon: MessageSquare },
      { to: "/notes", label: "Notes", icon: StickyNote },
      { to: "/flashcards", label: "Flashcards", icon: Layers },
      { to: "/quizzes", label: "Quiz", icon: HelpCircle },
    ],
  },
  {
    title: "Visual Learning",
    items: [
      { to: "/raman/tutor", label: "Mind Map", icon: Network },
      { to: "/raman/tutor", label: "Infographic", icon: ImageIcon },
    ],
  },
  {
    title: "Productivity",
    items: [
      { to: "/raman/planner", label: "Planner", icon: CalendarRange },
      { to: "/raman/memory", label: "Bookmarks", icon: Bookmark },
      { to: "/raman/uploads", label: "Downloads", icon: Download },
    ],
  },
  {
    title: "Assessment",
    items: [
      { to: "/quizzes", label: "Mock Test", icon: ClipboardList },
    ],
  },
];

export function SmartShortcuts() {
  return (
    <div className="space-y-3">
      {GROUPS.map((g) => (
        <div key={g.title}>
          <div className="mb-1.5 px-1 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
            {g.title}
          </div>
          <div
            className="flex gap-2 overflow-x-auto -mx-1 px-1 pb-1 snap-x snap-mandatory sm:grid sm:grid-cols-4 sm:overflow-visible sm:snap-none"
            role="list"
            aria-label={`${g.title} shortcuts`}
          >
            {g.items.map((s) => {
              const Icon = s.icon;
              return (
                <Link
                  key={`${g.title}-${s.label}`}
                  to={s.to}
                  role="listitem"
                  className="group snap-start shrink-0 w-32 sm:w-auto rounded-xl border border-border/60 bg-card p-3 hover:border-primary/40 hover:shadow-sm transition motion-safe:active:scale-[0.98]"
                >
                  <div className="size-8 rounded-lg bg-primary/10 grid place-items-center">
                    <Icon className="size-4 text-primary" aria-hidden="true" />
                  </div>
                  <div className="mt-2 text-xs font-semibold truncate">{s.label}</div>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
