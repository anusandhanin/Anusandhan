/**
 * Related Knowledge Panel — the surface of Learning Memory in the
 * Workspace. Collapsible; shows only the relation groups that actually
 * have items. Never interrupts studying.
 *
 * Data source: `learning-memory/service.ts` (Supabase-backed, RLS-scoped).
 * The panel triggers an idempotent chapter ingest on mount so the current
 * chapter's notes / decks / quizzes / weak topics all become linked
 * without any explicit "save" step.
 *
 * Clicking an item dispatches `anusandhan:open-object` with the
 * `LearningObject`. The workspace shell listens and switches to the right
 * tab; each mode can further use the payload to restore exact context.
 */

import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { Link as RouterLink } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import {
  BookOpen, Layers, Target, Network, FileText, MessageCircle, Bookmark,
  Sparkles, ChevronDown, RefreshCw, Link2,
} from "lucide-react";
import type { TopicWorkspace } from "@/lib/study-hub";
import type { LearningObject, RelatedBundle } from "@/lib/learning-memory/relationships";
import { EMPTY_BUNDLE, bundleTotal } from "@/lib/learning-memory/relationships";
import { getChapterBundle, ingestChapter } from "@/lib/learning-memory/knowledge-links";

export type RelatedKnowledgePanelProps = {
  chapter: { slug: string; label: string };
  subject?: string | null;
  data: TopicWorkspace | null;
};

/* Groups shown, in order, with icons. */
type Group = {
  key: keyof RelatedBundle;
  label: string;
  icon: LucideIcon;
};
const GROUPS: Group[] = [
  { key: "notes",              label: "Notes",              icon: BookOpen },
  { key: "flashcards",         label: "Flashcards",         icon: Layers },
  { key: "quizzes",            label: "Quiz",               icon: Target },
  { key: "mindmapNodes",       label: "Mind map",           icon: Network },
  { key: "pdfSections",        label: "PDF",                icon: FileText },
  { key: "ramanConversations", label: "Raman",              icon: MessageCircle },
  { key: "pyqs",               label: "PYQs",               icon: Bookmark },
  { key: "concepts",           label: "Concepts",           icon: Sparkles },
];

export const RelatedKnowledgePanel = memo(function RelatedKnowledgePanel({
  chapter, subject, data,
}: RelatedKnowledgePanelProps) {
  const [open, setOpen] = useState(true);
  const [loading, setLoading] = useState(false);
  const [bundle, setBundle] = useState<RelatedBundle>(EMPTY_BUNDLE);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Idempotent: registers current chapter artifacts as linked objects.
      await ingestChapter({ chapter, subject, data });
      const { bundle } = await getChapterBundle(chapter, subject);
      setBundle(bundle);
    } finally {
      setLoading(false);
    }
  }, [chapter, subject, data]);

  useEffect(() => { void load(); }, [load]);

  const total = useMemo(() => bundleTotal(bundle), [bundle]);

  return (
    <section
      className="rounded-3xl bg-white border border-black/5 overflow-hidden"
      style={{ boxShadow: "var(--mk-shadow-1)" }}
      aria-label="Related knowledge"
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-3 px-4 py-3 text-left mk-press"
        aria-expanded={open}
      >
        <span
          className="grid place-items-center size-8 rounded-full"
          style={{ background: "var(--warm-ink)", color: "#fff" }}
        >
          <Link2 className="size-4" strokeWidth={2.4} />
        </span>
        <span className="flex-1 min-w-0">
          <span className="block font-heading text-[13px] font-bold text-[color:var(--warm-ink)]">
            Related knowledge
          </span>
          <span className="block text-[11px] text-[color:var(--warm-ink)]/60">
            {loading ? "Linking…" : total ? `${total} linked` : "Nothing linked yet"}
          </span>
        </span>
        <ChevronDown
          className={`size-4 text-[color:var(--warm-ink)]/50 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="border-t border-black/5">
          {loading && total === 0 ? (
            <div className="p-4 text-[12px] text-[color:var(--warm-ink)]/55">Loading related knowledge…</div>
          ) : total === 0 ? (
            <EmptyState onRefresh={load} />
          ) : (
            <ul className="divide-y divide-black/5">
              {GROUPS.map((g) => {
                const items = bundle[g.key];
                if (!items.length) return null;
                return (
                  <li key={g.key} className="p-3">
                    <div className="flex items-center gap-2 mb-2">
                      <g.icon className="size-3.5 text-[color:var(--warm-ink)]/60" strokeWidth={2.4} />
                      <span className="text-[11px] uppercase tracking-widest font-bold text-[color:var(--warm-ink)]/60">
                        {g.label}
                      </span>
                      <span className="text-[11px] text-[color:var(--warm-ink)]/40">{items.length}</span>
                    </div>
                    <ul className="space-y-1">
                      {items.slice(0, 6).map((obj) => (
                        <li key={obj.id}>
                          <RelatedRow object={obj} />
                        </li>
                      ))}
                    </ul>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
});

function RelatedRow({ object }: { object: LearningObject }) {
  const commonCls = "mk-press w-full text-left rounded-xl px-2.5 py-1.5 hover:bg-[color:var(--warm-ink)]/6 transition block";
  const inner = (
    <span className="block text-[12.5px] text-[color:var(--warm-ink)] line-clamp-1">
      {object.title}
    </span>
  );
  if (object.kind === "concept") {
    return (
      <RouterLink to="/concepts/$conceptId" params={{ conceptId: object.id }} className={commonCls}>
        {inner}
      </RouterLink>
    );
  }
  const open = () => {
    if (typeof window === "undefined") return;
    window.dispatchEvent(new CustomEvent("anusandhan:open-object", { detail: object }));
  };
  return (
    <button type="button" onClick={open} className={commonCls}>
      {inner}
    </button>
  );
}

function EmptyState({ onRefresh }: { onRefresh: () => void }) {
  return (
    <div className="p-4 text-center">
      <p className="text-[12.5px] text-[color:var(--warm-ink)]/65 leading-snug">
        As you study, Anusandhan will link your notes, flashcards, quizzes and Raman conversations here.
      </p>
      <button
        type="button"
        onClick={onRefresh}
        className="mk-press mt-3 inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-[color:var(--warm-ink)]/8 text-[12px] font-semibold text-[color:var(--warm-ink)]"
      >
        <RefreshCw className="size-3.5" /> Rescan
      </button>
    </div>
  );
}
