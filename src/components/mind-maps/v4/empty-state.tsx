/**
 * Mind Maps V4 — Empty state.
 *
 * Warm, guided empty state with starter templates and recent topics.
 */

import { ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  STARTER_TEMPLATES,
  readRecentTopics,
  type EmptyStateTemplate,
} from "@/lib/mind-maps/v4/empty-states";

interface EmptyStateProps {
  onStart: (template: EmptyStateTemplate, topic?: string) => void;
  onOpenTopic?: (topic: string) => void;
}

export function EmptyState({ onStart, onOpenTopic }: EmptyStateProps) {
  const recents = readRecentTopics();

  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center gap-8 px-6 py-16 text-center">
      <div className="relative flex size-20 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-50 to-orange-50 shadow-inner">
        <Sparkles className="size-9 text-amber-600" aria-hidden />
        <span className="absolute -right-1 -top-1 inline-flex size-6 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-semibold text-white shadow">
          AI
        </span>
      </div>

      <div className="space-y-2">
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">
          Turn any idea into a living mind map
        </h2>
        <p className="mx-auto max-w-md text-sm text-muted-foreground">
          Pick a starter or describe your topic — Raman drafts the structure and you refine it from there.
        </p>
      </div>

      <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {STARTER_TEMPLATES.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onStart(t)}
            className="group flex h-full flex-col items-start gap-2 rounded-2xl border border-border/60 bg-card p-4 text-left transition-all hover:-translate-y-0.5 hover:border-border hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="text-2xl leading-none">{t.emoji}</div>
            <div className="text-sm font-medium text-foreground">{t.title}</div>
            <div className="text-xs text-muted-foreground">{t.description}</div>
            <div className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-foreground/70 group-hover:text-foreground">
              Start <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
            </div>
          </button>
        ))}
      </div>

      {recents.length > 0 && onOpenTopic && (
        <div className="w-full space-y-2">
          <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Recent topics
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {recents.map((t) => (
              <Button
                key={t}
                size="sm"
                variant="outline"
                onClick={() => onOpenTopic(t)}
                className="rounded-full"
              >
                {t}
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
