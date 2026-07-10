// Phase 3.2 — Universal Command Center
//
// A Spotlight/Raycast-style palette layered over the entire authenticated app.
// Opens on Cmd/Ctrl+K, "/" (when no input is focused), or programmatic call.
// Aggregates:
//   • Static navigation targets & quick actions (command-center.ts)
//   • Dynamic context (weak/strong topics, current mission, revision queue)
//   • Focus-mode / running-session priority commands
//   • "Ask Raman" fallback for any unmatched natural-language query
//
// Zero new schema. All dynamic data reuses existing hooks:
//   useStudentIntelligence, useDailyMission, useMissionSession.

import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import * as Icons from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  ALL_STATIC_ENTRIES,
  expandQueryKeywords,
  NAV_ENTRIES,
  ACTION_ENTRIES,
  pushRecent,
  readPinned,
  readRecent,
  togglePinned,
  type CommandEntry,
} from "@/lib/command-center";
import { useStudentIntelligence } from "@/lib/student-intelligence";
import { useDailyMission } from "@/lib/mission";
import { useMissionSession } from "@/lib/mission-session";
import { searchLearningAssets, type UnifiedAsset } from "@/lib/learning-assets.functions";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { learningMemory } from "@/lib/learning-memory/service";
import type { LearningObject, LearningObjectKind } from "@/lib/learning-memory/relationships";

function iconFor(name?: string) {
  if (!name) return Icons.ChevronRight;
  const I = (Icons as unknown as Record<string, Icons.LucideIcon | undefined>)[name];
  return I ?? Icons.ChevronRight;
}

function assetIcon(type: string): string {
  switch (type) {
    case "note": return "NotebookPen";
    case "flashcards": return "Layers";
    case "quiz": return "ListChecks";
    case "mindmap": return "Network";
    case "mock": return "Timer";
    case "pyq": return "FileText";
    case "raman_session":
    case "raman_explanation": return "Bot";
    case "formula_sheet":
    case "cheat_sheet": return "Sigma";
    case "summary": return "AlignLeft";
    case "diagram": return "Image";
    case "revision_pack": return "RefreshCw";
    default: return "FileText";
  }
}

export function UniversalCommandCenter() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const si = useStudentIntelligence();
  const mission = useDailyMission("standard");
  const sess = useMissionSession();

  // Global keyboard shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const isK = e.key === "k" || e.key === "K";
      if (isK && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((v) => !v);
        return;
      }
      // "/" opens palette when not typing in an input
      if (e.key === "/" && !open) {
        const t = e.target as HTMLElement | null;
        const tag = t?.tagName;
        const editable = t?.isContentEditable;
        if (tag !== "INPUT" && tag !== "TEXTAREA" && !editable) {
          e.preventDefault();
          setOpen(true);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    // Expose an imperative opener for triggers elsewhere in the app
    (window as unknown as { openCommandCenter?: () => void }).openCommandCenter = () => setOpen(true);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Reset query when closing
  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  const execute = useCallback(
    (entry: CommandEntry) => {
      pushRecent(entry.id);
      setOpen(false);

      // Custom actions
      if (entry.action === "start-mission") {
        if (!sess.isRunning && mission.tasks.length) sess.start(mission.tasks);
        navigate({ to: "/dashboard" });
        return;
      }
      if (entry.action === "resume-focus") {
        navigate({ to: "/dashboard" });
        return;
      }
      if (entry.action === "ask-raman") {
        // Persist question for Raman to pick up if it opts in later
        try {
          if (query.trim()) localStorage.setItem("raman.pending-question", query.trim());
        } catch { /* noop */ }
        navigate({ to: "/ai/nova" });
        return;
      }
      if (entry.action === "toggle-pin") {
        togglePinned(entry.id.replace(/^pin:/, ""));
        return;
      }
      if (entry.action === "lm-open") {
        const obj = (entry as CommandEntry & { data?: LearningObject }).data;
        if (!obj) return;
        if (obj.kind === "concept") {
          navigate({ to: "/concepts/$conceptId", params: { conceptId: obj.id } });
          return;
        }
        try {
          window.dispatchEvent(new CustomEvent("anusandhan:open-object", { detail: obj }));
        } catch { /* noop */ }
        navigate({ to: "/workspace" });
        return;
      }

      if (entry.to) {
        navigate({ to: entry.to, search: entry.search as never });
      }
    },
    [mission, sess, navigate, query],
  );

  // ---- Context-aware priority group ----
  const contextEntries: CommandEntry[] = useMemo(() => {
    const list: CommandEntry[] = [];
    if (sess.isRunning) {
      list.push({
        id: "ctx.resume", label: "Resume Focus Mode", group: "context",
        action: "resume-focus", icon: "Focus",
        hint: `${sess.progressPct}% · ${sess.remainingMinutes}m left`,
      });
    } else if (mission.tasks.length) {
      list.push({
        id: "ctx.startMission", label: "Start today's mission", group: "context",
        action: "start-mission", icon: "Rocket",
        hint: `${mission.tasks.length} tasks · ${mission.totalMinutes}m`,
      });
    }
    return list;
  }, [sess.isRunning, sess.progressPct, sess.remainingMinutes, mission.tasks.length, mission.totalMinutes]);

  // ---- Dynamic student entries ----
  const dynamicEntries: CommandEntry[] = useMemo(() => {
    const list: CommandEntry[] = [];
    const weak = si.data?.mastery?.weak?.slice(0, 5) ?? [];
    const strong = si.data?.mastery?.strong?.slice(0, 3) ?? [];
    for (const w of weak) {
      list.push({
        id: `weak:${w.concept_id}`,
        label: `Study weak topic: ${w.title}`,
        hint: `${w.subject ?? ""}${w.chapter ? " · " + w.chapter : ""} · ${Math.round((w.mastery ?? 0) * 100)}% mastery`,
        group: "student",
        icon: "TrendingDown",
        keywords: ["weak", "practice", w.subject ?? "", w.chapter ?? ""],
        to: w.slug ? `/study-hub/${w.slug}` : "/performance",
      });
    }
    for (const s of strong) {
      list.push({
        id: `strong:${s.concept_id}`,
        label: `Strong topic: ${s.title}`,
        hint: `${s.subject ?? ""} · ${Math.round((s.mastery ?? 0) * 100)}% mastery`,
        group: "student",
        icon: "TrendingUp",
        keywords: ["strong", s.subject ?? ""],
        to: s.slug ? `/study-hub/${s.slug}` : "/performance",
      });
    }
    return list;
  }, [si.data]);

  // ---- Recent & pinned ----
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [pinnedIds, setPinnedIds] = useState<string[]>([]);
  useEffect(() => {
    if (open) {
      setRecentIds(readRecent());
      setPinnedIds(readPinned());
    }
  }, [open]);

  // Debounced query for content-intelligence asset search
  const searchAssets = useServerFn(searchLearningAssets);
  const [debouncedQuery, setDebouncedQuery] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 180);
    return () => clearTimeout(t);
  }, [query]);
  const assetsQuery = useQuery({
    queryKey: ["command-assets", debouncedQuery],
    enabled: open,
    queryFn: () => searchAssets({ data: { q: debouncedQuery, limit: 12 } }),
    staleTime: 30_000,
  });
  const assetEntries: CommandEntry[] = useMemo(() => {
    const items: UnifiedAsset[] = assetsQuery.data?.items ?? [];
    return items.map((a) => ({
      id: `asset:${a.asset_type}:${a.id}`,
      label: a.title || "Untitled",
      hint: [a.asset_type, a.subject, a.topic].filter(Boolean).join(" · "),
      group: "learning",
      icon: assetIcon(a.asset_type),
      to: a.route_to,
      keywords: [a.asset_type, a.subject ?? "", a.topic ?? ""],
    }));
  }, [assetsQuery.data]);

  // Concept-page shortcuts derived from the topics of matched assets.
  // A search for "quadratic equations" surfaces the concept page FIRST,
  // then the individual notes/quizzes/flashcards under it.
  const conceptEntries: CommandEntry[] = useMemo(() => {
    const items: UnifiedAsset[] = assetsQuery.data?.items ?? [];
    const seen = new Set<string>();
    const out: CommandEntry[] = [];
    for (const a of items) {
      const topic = (a.topic ?? "").trim();
      if (!topic) continue;
      const key = topic.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        id: `concept:${key}`,
        label: `Open concept: ${topic}`,
        hint: a.subject ? `${a.subject} · all resources` : "all resources",
        group: "concept",
        icon: "Compass",
        to: `/concept/${encodeURIComponent(topic.toLowerCase())}${a.subject ? `?subject=${encodeURIComponent(a.subject)}` : ""}`,
        keywords: ["concept", "topic", a.subject ?? "", topic],
      });
      if (out.length >= 5) break;
    }
    return out;
  }, [assetsQuery.data]);

  /* ── Learning Memory search (composes existing learning_objects) ── */
  const lmQuery = useQuery({
    queryKey: ["command-lm", debouncedQuery],
    enabled: open && debouncedQuery.length >= 2,
    queryFn: () => learningMemory.search(debouncedQuery, 30),
    staleTime: 30_000,
  });
  const lmEntries: CommandEntry[] = useMemo(() => {
    const items = lmQuery.data ?? [];
    if (!items.length) return [];
    const q = debouncedQuery.toLowerCase();
    const ranked = items
      .map((o) => ({ o, score: rankLearningObject(o, q) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 12);
    return ranked.map(({ o }) => ({
      id: `lm:${o.id}`,
      label: o.title,
      hint: [KIND_LABEL[o.kind] ?? o.kind, o.subject, o.chapter, formatRelative(o.updatedAt)]
        .filter(Boolean).join(" · "),
      group: "memory",
      icon: KIND_ICON[o.kind] ?? "FileText",
      action: "lm-open",
      keywords: [o.kind, o.subject ?? "", o.chapter ?? ""],
      data: o,
    } as CommandEntry & { data: LearningObject }));
  }, [lmQuery.data, debouncedQuery]);

  const byId = useMemo(() => {
    const map = new Map<string, CommandEntry>();
    for (const e of [...ALL_STATIC_ENTRIES, ...dynamicEntries, ...contextEntries, ...assetEntries, ...conceptEntries, ...lmEntries]) map.set(e.id, e);
    return map;
  }, [dynamicEntries, contextEntries, assetEntries, conceptEntries, lmEntries]);

  const recentEntries = recentIds.map((id) => byId.get(id)).filter(Boolean) as CommandEntry[];
  const pinnedEntries = pinnedIds.map((id) => byId.get(id)).filter(Boolean) as CommandEntry[];

  const trimmed = query.trim();
  const askRamanEntry: CommandEntry = {
    id: "raman.ask",
    label: trimmed ? `Ask Raman: "${trimmed}"` : "Ask Raman anything",
    hint: "Opens Raman with your question",
    group: "raman",
    action: "ask-raman",
    icon: "Bot",
  };

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput
        placeholder="Search anything, or ask Raman…  (Ctrl/Cmd + K)"
        value={query}
        onValueChange={setQuery}
      />
      <CommandList>
        <CommandEmpty>
          <div className="py-8 px-4 text-center animate-fade-up motion-reduce:animate-none">
            <div aria-hidden className="mx-auto mb-3 size-10 rounded-2xl bg-brand-soft text-brand grid place-items-center">
              <Icons.Sparkles className="size-5" />
            </div>
            <div className="text-sm font-heading font-bold">Nothing matches yet</div>
            <p className="text-xs text-muted-foreground mt-1 max-w-xs mx-auto leading-relaxed">
              Try a topic, chapter, or a natural question — or press <kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-semibold">Enter</kbd> to ask Raman directly.
            </p>
          </div>
        </CommandEmpty>


        {contextEntries.length > 0 && (
          <>
            <CommandGroup heading="Right now">
              {contextEntries.map((e) => renderItem(e, execute))}
            </CommandGroup>
            <CommandSeparator />
          </>
        )}

        {!trimmed && pinnedEntries.length > 0 && (
          <>
            <CommandGroup heading="Pinned">
              {pinnedEntries.map((e) => renderItem(e, execute))}
            </CommandGroup>
            <CommandSeparator />
          </>
        )}

        {!trimmed && recentEntries.length > 0 && (
          <>
            <CommandGroup heading="Recent">
              {recentEntries.map((e) => renderItem(e, execute))}
            </CommandGroup>
            <CommandSeparator />
          </>
        )}

        <CommandGroup heading="Quick actions">
          {ACTION_ENTRIES.map((e) => renderItem(withKeywords(e, query), execute))}
        </CommandGroup>

        {lmEntries.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Learning memory">
              {lmEntries.map((e) => renderItem(e, execute))}
            </CommandGroup>
          </>
        )}

        {conceptEntries.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Concept pages">
              {conceptEntries.map((e) => renderItem(e, execute))}
            </CommandGroup>
          </>
        )}

        {assetEntries.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Your content">
              {assetEntries.map((e) => renderItem(e, execute))}
            </CommandGroup>
          </>
        )}

        {dynamicEntries.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Your topics">
              {dynamicEntries.map((e) => renderItem(withKeywords(e, query), execute))}
            </CommandGroup>
          </>
        )}

        <CommandSeparator />
        <CommandGroup heading="Navigate">
          {NAV_ENTRIES.map((e) => renderItem(withKeywords(e, query), execute))}
        </CommandGroup>

        <CommandSeparator />
        <CommandGroup heading="Raman">
          {renderItem(askRamanEntry, execute)}
        </CommandGroup>

        {/* Small footer hint */}
        <div className="px-3 py-2 text-[11px] text-muted-foreground border-t border-border/40">
          {pathname} · ↑↓ navigate · ↵ open · Esc close
        </div>
      </CommandList>
    </CommandDialog>
  );
}

function withKeywords(entry: CommandEntry, query: string): CommandEntry {
  if (!query) return entry;
  const expanded = expandQueryKeywords(query);
  if (expanded === query) return entry;
  return { ...entry, keywords: [...(entry.keywords ?? []), expanded] };
}

function renderItem(entry: CommandEntry, execute: (e: CommandEntry) => void) {
  const Icon = iconFor(entry.icon);
  const value = [entry.label, ...(entry.keywords ?? [])].join(" ");
  return (
    <CommandItem key={entry.id} value={value} onSelect={() => execute(entry)}>
      <Icon className="mr-2 h-4 w-4 text-muted-foreground" />
      <span className="flex-1">{entry.label}</span>
      {entry.hint && (
        <span className="ml-3 text-xs text-muted-foreground">{entry.hint}</span>
      )}
    </CommandItem>
  );
}

/* ────────── Learning Memory helpers ────────── */

const KIND_LABEL: Partial<Record<LearningObjectKind, string>> = {
  concept: "Concept", note: "Note", flashcard: "Flashcard", flashcard_deck: "Flashcards",
  quiz: "Quiz", quiz_question: "Quiz question", quiz_attempt: "Quiz attempt",
  mindmap: "Mind map", mindmap_node: "Mind map node",
  pdf: "PDF", pdf_section: "PDF section", pdf_highlight: "Highlight",
  formula: "Formula", definition: "Definition", example: "Example", pyq: "PYQ",
  raman_conversation: "Raman", weak_topic: "Weak topic", chapter: "Chapter",
};

const KIND_ICON: Partial<Record<LearningObjectKind, string>> = {
  concept: "Compass", note: "NotebookPen",
  flashcard: "Layers", flashcard_deck: "Layers",
  quiz: "Target", quiz_question: "Target", quiz_attempt: "Target",
  mindmap: "Network", mindmap_node: "Network",
  pdf: "FileText", pdf_section: "FileText", pdf_highlight: "Highlighter",
  formula: "Sigma", definition: "BookOpen", example: "Lightbulb",
  pyq: "Bookmark", raman_conversation: "MessageCircle",
  weak_topic: "TrendingDown", chapter: "BookOpen",
};

function rankLearningObject(o: LearningObject, q: string): number {
  const t = o.title.toLowerCase();
  let s = 0;
  if (t === q) s += 100;
  else if (t.startsWith(q)) s += 60;
  else if (t.includes(q)) s += 30;
  if (o.kind === "concept") s += 15;
  if (o.kind === "chapter") s += 8;
  const age = Date.now() - new Date(o.updatedAt).getTime();
  const days = age / 86_400_000;
  s += Math.max(0, 20 - days);       // recency boost
  return s;
}

function formatRelative(iso: string): string {
  const d = new Date(iso).getTime();
  if (Number.isNaN(d)) return "";
  const diff = Date.now() - d;
  const mins = Math.round(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}
