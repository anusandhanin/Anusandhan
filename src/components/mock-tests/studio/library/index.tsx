// Intelligent Mock Library — Phase 3.
// Composes independent shelves over the existing tests/attempts collections.
// No new storage, no duplicate filtering — reuses categorize.ts + dashboard metrics.

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Plus, Search } from "lucide-react";
import type { MockTest, MockAttempt, MockFolder } from "@/lib/mock-tests";
import { loadContinue } from "@/lib/mock-tests";
import { useMockDashboardMetrics, type MockRecommendation } from "../dashboard/metrics";
import {
  SMART_FILTERS, type SmartFilterId,
  applySmartFilter, categorize, searchMatches,
  CATEGORY_META, type LibraryCategory,
} from "./categorize";
import { ContinueShelf } from "./continue-shelf";
import { RecommendedShelf } from "./recommended-shelf";
import { LibraryShelf, GridShelf } from "./library-shelf";
import type { TestCardAction } from "./test-card";
import { SectionHeader, ThemedEmptyState } from "@/components/system";
import { COPY } from "@/lib/microcopy";

export type StudioLibraryProps = {
  tests: MockTest[];
  folders: MockFolder[]; // preserved for API compatibility (folder edits stay in advanced flows)
  attempts: MockAttempt[];
  onBack: () => void;
  onCreate: () => void;
  onPyq: () => void;
  onStart: (t: MockTest) => void;
  onResume: (a: MockAttempt) => void;
  onReview: (a: MockAttempt) => void;
  setTests: (t: MockTest[]) => void;
};

/** Debounced search input hook. */
function useDebounced<T>(value: T, delay = 150): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return v;
}

const SHELF_ORDER: LibraryCategory[] = [
  "full_length", "subject", "topic", "mini",
  "adaptive", "pyq", "expected", "daily", "custom",
];

export function StudioLibrary(props: StudioLibraryProps) {
  const { tests, attempts, onBack, onCreate, onPyq, onStart, onResume, onReview, setTests } = props;

  const [rawQ, setRawQ] = useState("");
  const q = useDebounced(rawQ, 150);
  const [filter, setFilter] = useState<SmartFilterId>("all");

  const continueId = typeof window !== "undefined" ? loadContinue() : null;
  const metrics = useMockDashboardMetrics({ tests, attempts, continueId });

  const visible = useMemo(() => {
    const live = tests.filter((t) => !t.archived);
    const searched = q ? live.filter((t) => searchMatches(t, q)) : live;
    return applySmartFilter(searched, attempts, filter);
  }, [tests, attempts, filter, q]);

  const actions: TestCardAction = useMemo(() => ({
    onStart,
    onResume,
    onReview,
    onToggleBookmark: (t) =>
      setTests(tests.map((x) => (x.id === t.id ? { ...x, pinned: !x.pinned, updatedAt: Date.now() } : x))),
    onDuplicate: (t) =>
      setTests([
        { ...t, id: crypto.randomUUID(), title: `${t.title} (copy)`, createdAt: Date.now(), updatedAt: Date.now(), pinned: false },
        ...tests,
      ]),
    onDelete: (t) => {
      if (typeof window !== "undefined" && !window.confirm("Delete this test?")) return;
      setTests(tests.filter((x) => x.id !== t.id));
    },
  }), [tests, setTests, onStart, onResume, onReview]);

  // Shelves derived from `visible` so filters and search apply everywhere.
  const shelves = useMemo(() => {
    const bookmarked = visible.filter((t) => t.pinned);
    const recentlyGenerated = [...visible]
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 8);
    const completedIds = new Set(
      attempts.filter((a) => a.status === "submitted").map((a) => a.testId),
    );
    const completed = visible.filter((t) => completedIds.has(t.id));
    const drafts = visible.filter((t) => !completedIds.has(t.id));

    const byCategory: Record<LibraryCategory, MockTest[]> = {
      full_length: [], subject: [], topic: [], mini: [],
      adaptive: [], pyq: [], expected: [], daily: [], custom: [],
    };
    for (const t of visible) byCategory[categorize(t)].push(t);

    return { bookmarked, recentlyGenerated, completed, drafts, byCategory };
  }, [visible, attempts]);

  const handleRec = (rec: MockRecommendation) => {
    switch (rec.action) {
      case "create":   return onCreate();
      case "pyq":      return onPyq();
      case "library":  return; // already here
      case "continue": {
        const att = attempts.find((a) => a.status === "in_progress");
        if (att) onResume(att);
        return;
      }
    }
  };

  const showingSearchResults = q.trim().length > 0 || filter !== "all";

  return (
    <div className="space-y-5">
      {/* Header */}
      <SectionHeader
        as="h1"
        title={COPY.terms.library}
        action={
          <>
            <button
              aria-label="Back"
              onClick={onBack}
              className="p-2 rounded-lg hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeft className="size-4" aria-hidden />
            </button>
            <button
              onClick={onCreate}
              className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl font-semibold inline-flex items-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Plus className="size-4" aria-hidden /> New {COPY.terms.mock.toLowerCase()}
            </button>
          </>
        }
      />


      {/* Sticky search + smart filters */}
      <div className="sticky top-0 z-10 -mx-2 px-2 py-2 bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70 space-y-2">
        <div className="relative">
          <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={rawQ}
            onChange={(e) => setRawQ(e.target.value)}
            placeholder="Search title, subject, topic…"
            aria-label="Search mocks"
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
          />
        </div>
        <div
          role="tablist"
          aria-label="Smart filters"
          className="flex gap-2 overflow-x-auto scrollbar-none -mx-1 px-1"
        >
          {SMART_FILTERS.map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(f.id)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                  active
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "border-border hover:border-indigo-300 dark:hover:border-indigo-700"
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* When searching/filtering, show a flat grid. Otherwise, show intelligent shelves. */}
      {showingSearchResults ? (
        <GridShelf
          title={q ? `Results for "${q}"` : undefined}
          tests={visible}
          attempts={attempts}
          actions={actions}
          emptyNode={
            <div className="rounded-2xl border border-dashed border-border p-10 text-center bg-muted/20">
              <p className="text-sm text-muted-foreground">No mocks match your search.</p>
              <button
                onClick={onCreate}
                className="mt-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                Generate a new mock →
              </button>
            </div>
          }
        />
      ) : (
        <div className="space-y-6">
          <ContinueShelf tests={tests} attempts={attempts} onResume={onResume} />
          <RecommendedShelf metrics={metrics} onAction={handleRec} />

          <LibraryShelf
            title="Recently Generated"
            description="Your newest mocks."
            tests={shelves.recentlyGenerated}
            attempts={attempts}
            actions={actions}
            emptyHint="No mocks yet. Generate your first one."
            emptyCta={{ label: "Generate mock", onClick: onCreate }}
          />

          <LibraryShelf
            title="Bookmarked"
            description="Mocks you saved to revisit."
            tests={shelves.bookmarked}
            attempts={attempts}
            actions={actions}
            emptyHint="No bookmarks. Tap the bookmark icon on any card to save it."
          />

          {SHELF_ORDER.map((cat) => {
            const list = shelves.byCategory[cat];
            const meta = CATEGORY_META[cat];
            const ctaHandler = cat === "pyq" ? onPyq : onCreate;
            const ctaLabel =
              cat === "pyq" ? "Open PYQ studio" :
              cat === "adaptive" ? "Generate one" :
              cat === "full_length" ? "Start a full-length" :
              cat === "mini" ? "Create mini mock" :
              cat === "topic" ? "Create topic mock" :
              cat === "subject" ? "Create subject mock" :
              "Generate one";
            return (
              <LibraryShelf
                key={cat}
                title={meta.label}
                tests={list}
                attempts={attempts}
                actions={actions}
                emptyHint={meta.emptyHint}
                emptyCta={{ label: ctaLabel, onClick: ctaHandler }}
              />
            );
          })}

          <LibraryShelf
            title="Completed"
            description="Review what you've submitted."
            tests={shelves.completed}
            attempts={attempts}
            actions={actions}
            emptyHint="No completed mocks yet."
          />

          <LibraryShelf
            title="Drafts"
            description="Generated but not yet attempted."
            tests={shelves.drafts}
            attempts={attempts}
            actions={actions}
            emptyHint="Every mock has been attempted."
          />
        </div>
      )}
    </div>
  );
}
