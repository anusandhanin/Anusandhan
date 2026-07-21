/**
 * Cross-Workspace Intelligence
 *
 * Reads what the student just created / practiced and recommends the
 * next natural step across the Anusandhan ecosystem:
 *
 *   Notes → Flashcards → Quiz → Mind Map → PYQs → Revision
 *
 * Purely derived from LearningHubData + recent unified assets.
 * No new tables, no new endpoints.
 */
import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  StickyNote,
  FileText,
  Sparkles,
  Network,
  ClipboardList,
  Repeat,
  BookOpen,
} from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import type { LearningHubData } from "@/lib/learning-engine.functions";
import {
  searchLearningAssets,
  type UnifiedAsset,
} from "@/lib/learning-assets.functions";

type StepKind =
  | "notes"
  | "flashcards"
  | "quiz"
  | "mindmap"
  | "pyq"
  | "revision";

interface Step {
  kind: StepKind;
  title: string;
  reason: string;
  href: string;
  icon: typeof StickyNote;
}

const KIND_ICON: Record<StepKind, typeof StickyNote> = {
  notes: FileText,
  flashcards: StickyNote,
  quiz: ClipboardList,
  mindmap: Network,
  pyq: BookOpen,
  revision: Repeat,
};

/** Build a suggested chain from the most recent artifact type. */
function chainFor(seed: UnifiedAsset | null, topic: string | null): Step[] {
  const t = topic ? encodeURIComponent(topic) : "";
  const suffix = t ? `?topic=${t}` : "";
  const label = topic ?? seed?.title ?? "this concept";

  const all: Record<StepKind, Step> = {
    notes: {
      kind: "notes",
      title: `Turn ${label} into notes`,
      reason: "A tight summary anchors everything else.",
      href: `/notes/workspace${suffix}`,
      icon: FileText,
    },
    flashcards: {
      kind: "flashcards",
      title: `Flashcards from ${label}`,
      reason: "Spaced repetition locks the definitions in.",
      href: `/flashcards${suffix}`,
      icon: StickyNote,
    },
    quiz: {
      kind: "quiz",
      title: `Quiz yourself on ${label}`,
      reason: "10 questions surface what you actually retained.",
      href: `/quizzes${suffix}`,
      icon: ClipboardList,
    },
    mindmap: {
      kind: "mindmap",
      title: `Visualise ${label}`,
      reason: "A mind map shows the shape of the chapter.",
      href: `/mind-maps${suffix}`,
      icon: Network,
    },
    pyq: {
      kind: "pyq",
      title: `Try PYQs on ${label}`,
      reason: "See how the exam actually asks it.",
      href: `/study/pyq-practice${suffix}`,
      icon: BookOpen,
    },
    revision: {
      kind: "revision",
      title: `Schedule revision`,
      reason: "Come back in 3 days — that's when memory dips.",
      href: `/revision`,
      icon: Repeat,
    },
  };

  // Chain based on what already exists.
  const start: StepKind = ((): StepKind => {
    if (!seed) return "notes";
    const at = String(seed.asset_type);
    if (at.includes("note")) return "flashcards";
    if (at.includes("flashcard")) return "quiz";
    if (at.includes("quiz")) return "mindmap";
    if (at.includes("mindmap")) return "pyq";
    if (at.includes("pyq")) return "revision";
    if (at.includes("mock")) return "revision";
    return "flashcards";
  })();

  const order: StepKind[] = [
    "notes",
    "flashcards",
    "quiz",
    "mindmap",
    "pyq",
    "revision",
  ];
  const startIdx = order.indexOf(start);
  return order.slice(startIdx, startIdx + 4).map((k) => all[k]);
}

export function CrossWorkspaceRecommendations({
  data,
}: {
  data: LearningHubData;
}) {
  const search = useServerFn(searchLearningAssets);
  const { data: assets } = useQuery({
    queryKey: ["cross-workspace-seed"],
    queryFn: () => search({ data: { q: "", limit: 6 } }),
    staleTime: 60_000,
  });

  const { seed, topic, chain } = useMemo(() => {
    const seed = (assets?.items?.[0] as UnifiedAsset | undefined) ?? null;
    const topic =
      seed?.topic ??
      seed?.subject ??
      data.recent[0]?.topic ??
      data.recent[0]?.subject ??
      null;
    return { seed, topic, chain: chainFor(seed, topic) };
  }, [assets, data.recent]);

  if (!chain.length) return null;

  return (
    <section
      aria-labelledby="xw-title"
      className="space-y-3"
    >
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2
            id="xw-title"
            className="text-xl sm:text-2xl font-semibold tracking-tight"
          >
            What Raman would do next
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            {seed
              ? `Based on ${seed.title}${topic ? ` · ${topic}` : ""}`
              : "A guided path across notes, flashcards, quizzes and revision."}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {chain.map((step, i) => {
          const Icon = KIND_ICON[step.kind] ?? Sparkles;
          return (
            <Link
              key={step.kind}
              to={step.href}
              className="group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-2xl"
            >
              <Card className="h-full border-border/60 hover:border-primary/50 hover:shadow-sm transition-all">
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                      Step {i + 1}
                    </span>
                    <Icon
                      className="h-4 w-4 text-primary"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="font-semibold leading-snug line-clamp-2">
                    {step.title}
                  </div>
                  <div className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                    {step.reason}
                  </div>
                  <div className="pt-1 inline-flex items-center gap-1 text-xs text-primary opacity-70 group-hover:opacity-100 transition-opacity">
                    Open <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
