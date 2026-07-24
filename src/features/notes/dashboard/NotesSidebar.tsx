import { Link } from "@tanstack/react-router";
import { memo, useMemo } from "react";
import { Pin, Star, FolderOpen, FileText, ArrowRight, Network } from "lucide-react";
import type { StudyNote } from "./types";

/**
 * Compact right-rail for the Notes dashboard.
 * Only shows the latest 3 recent items — everything else lives in Library.
 */
export function NotesSidebar({ notes }: { notes: StudyNote[] }) {
  const { recent, pinned, favorites } = useMemo(() => ({
    recent: notes.slice(0, 3),
    pinned: notes.filter((n) => (n as { pinned?: boolean }).pinned).slice(0, 3),
    favorites: notes.filter((n) => (n as { favorite?: boolean }).favorite).slice(0, 3),
  }), [notes]);

  return (
    <aside className="space-y-6" aria-label="Notes navigation">
      <SidebarBlock title="Recent Notes" tone="emerald">
        {recent.length === 0 ? (
          <EmptyRow text="No notes yet" />
        ) : (
          recent.map((n) => <SideRow key={n.id} to="/notes/workspace" search={{ id: n.id }} label={n.title} sub={n.subject || "General"} />)
        )}
      </SidebarBlock>

      <SidebarBlock title="Pinned" icon={Pin} tone="amber">
        {pinned.length === 0 ? (
          <EmptyRow text="Pin a note for quick access" />
        ) : (
          pinned.map((n) => <SideRow key={n.id} to="/notes/workspace" search={{ id: n.id }} label={n.title} sub={n.subject || "General"} />)
        )}
      </SidebarBlock>

      <SidebarBlock title="Favorites" icon={Star} tone="rose">
        {favorites.length === 0 ? (
          <EmptyRow text="Star notes you love" />
        ) : (
          favorites.map((n) => <SideRow key={n.id} to="/notes/workspace" search={{ id: n.id }} label={n.title} sub={n.subject || "General"} />)
        )}
      </SidebarBlock>

      <SidebarBlock title="Collections" icon={FolderOpen} tone="sky">
        <EmptyRow text="Group notes into collections" />
      </SidebarBlock>

      <Link
        to="/notes/notebook"
        className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/40 px-4 py-3 text-sm font-medium text-emerald-900 hover:bg-emerald-50 transition-colors"
      >
        <span className="flex items-center gap-2"><Network className="size-4" /> Open Notebook</span>
        <ArrowRight className="size-4 text-emerald-700" aria-hidden />
      </Link>

      <Link
        to="/notes/workspace"
        className="flex items-center justify-between rounded-xl border border-canvas-line/60 bg-white px-4 py-3 text-sm font-medium text-canvas-ink hover:border-emerald-200 hover:bg-emerald-50/40 transition-colors"
      >
        See All Notes
        <ArrowRight className="size-4 text-emerald-700" aria-hidden />
      </Link>
    </aside>
  );
}

const SidebarBlock = memo(function SidebarBlock({
  title, icon: Icon, tone, children,
}: {
  title: string;
  icon?: typeof Pin;
  tone: "emerald" | "amber" | "rose" | "sky";
  children: React.ReactNode;
}) {
  const toneCls =
    tone === "amber" ? "text-amber-700" :
    tone === "rose" ? "text-rose-700" :
    tone === "sky" ? "text-sky-700" : "text-emerald-700";
  return (
    <div>
      <div className={`mb-2 flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase ${toneCls}`}>
        {Icon ? <Icon className="size-3.5" /> : null}
        {title}
      </div>
      <div className="space-y-1">{children}</div>
    </div>
  );
});

const SideRow = memo(function SideRow({ to, search, label, sub }: { to: string; search?: Record<string, string>; label: string; sub?: string }) {
  return (
    <Link
      to={to}
      search={search as never}
      className="group flex items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-white transition-colors"
    >
      <FileText className="size-3.5 text-canvas-ink/40 group-hover:text-emerald-600 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-medium text-canvas-ink truncate">{label}</div>
        {sub ? <div className="text-[11px] text-canvas-ink/50 truncate">{sub}</div> : null}
      </div>
    </Link>
  );
});

const EmptyRow = memo(function EmptyRow({ text }: { text: string }) {
  return <div className="px-2.5 py-2 text-[12px] text-canvas-ink/45 italic">{text}</div>;
});
}
