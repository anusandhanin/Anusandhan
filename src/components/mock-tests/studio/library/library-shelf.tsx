import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import type { MockTest, MockAttempt } from "@/lib/mock-tests";
import { TestCard, type TestCardAction } from "./test-card";

/** Horizontal-scroll shelf. Renders nothing when empty AND no emptyCta provided. */
export function LibraryShelf({
  title, description, tests, attempts, actions, emptyHint, emptyCta,
}: {
  title: string;
  description?: string;
  tests: MockTest[];
  attempts: MockAttempt[];
  actions: TestCardAction;
  emptyHint?: string;
  emptyCta?: { label: string; onClick: () => void };
}) {
  const isEmpty = tests.length === 0;
  if (isEmpty && !emptyCta) return null;

  return (
    <section aria-label={title} className="space-y-2">
      <header className="flex items-baseline justify-between gap-3 px-1">
        <div>
          <h2 className="font-heading font-semibold text-base">{title}</h2>
          {description && (
            <p className="text-[11px] text-muted-foreground">{description}</p>
          )}
        </div>
        {emptyCta && isEmpty && (
          <button
            onClick={emptyCta.onClick}
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-0.5"
          >
            {emptyCta.label} <ChevronRight className="size-3" />
          </button>
        )}
      </header>
      {isEmpty ? (
        <EmptyShelf hint={emptyHint || "Nothing here yet."} cta={emptyCta} />
      ) : (
        <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 -mx-1 px-1 scroll-smooth">
          {tests.map((t) => (
            <TestCard
              key={t.id}
              test={t}
              attempts={attempts}
              actions={actions}
              compact
            />
          ))}
        </div>
      )}
    </section>
  );
}

function EmptyShelf({
  hint, cta,
}: {
  hint: string;
  cta?: { label: string; onClick: () => void };
}) {
  return (
    <div className="rounded-2xl border border-dashed border-border p-6 text-center bg-muted/20">
      <p className="text-sm text-muted-foreground">{hint}</p>
      {cta && (
        <button
          onClick={cta.onClick}
          className="mt-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
        >
          {cta.label} →
        </button>
      )}
    </div>
  );
}

/** Grid shelf — used when search/filters produce a flat result set. */
export function GridShelf({
  title, tests, attempts, actions, emptyNode,
}: {
  title?: string;
  tests: MockTest[];
  attempts: MockAttempt[];
  actions: TestCardAction;
  emptyNode?: ReactNode;
}) {
  if (tests.length === 0) return <>{emptyNode}</>;
  return (
    <section aria-label={title || "Results"} className="space-y-2">
      {title && <h2 className="font-heading font-semibold text-base px-1">{title}</h2>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {tests.map((t) => (
          <TestCard key={t.id} test={t} attempts={attempts} actions={actions} />
        ))}
      </div>
    </section>
  );
}
