/**
 * Phase F — Reader empty state. Additive.
 */
import { BookOpen } from "lucide-react";
import { Link } from "@tanstack/react-router";

export function ReaderEmptyState({ title, hint }: { title?: string; hint?: string }) {
  return (
    <section
      role="region"
      aria-label="Nothing to read yet"
      className="mx-auto mt-16 max-w-lg text-center motion-fx-rise"
    >
      <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-[var(--fx-radius-lg)] glass-fx">
        <BookOpen className="size-6 text-muted-foreground" aria-hidden />
      </div>
      <h2 className="text-lg font-semibold text-foreground">
        {title ?? "This note is waiting for content"}
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        {hint ?? "Once content is added, it will appear here with your saved highlights, bookmarks, and AI study tools."}
      </p>
      <div className="mt-6 flex justify-center gap-2">
        <Link
          to="/notes"
          className="interactive-fx inline-flex h-9 items-center rounded-[var(--fx-radius-sm)] bg-foreground px-4 text-sm font-medium text-background"
        >
          Browse notes
        </Link>
      </div>
    </section>
  );
}
