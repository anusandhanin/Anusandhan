/**
 * Phase F — Reader error state. Additive.
 * Explains the problem, offers recovery, preserves user context.
 */
import { AlertTriangle } from "lucide-react";
import { useRouter } from "@tanstack/react-router";

export function ReaderErrorState({
  error,
  reset,
}: {
  error?: Error | null;
  reset?: () => void;
}) {
  const router = useRouter();
  const message =
    error?.message?.trim() ||
    "We couldn't load this note. Your highlights and progress are safe.";
  return (
    <section
      role="alert"
      aria-live="assertive"
      className="mx-auto mt-16 max-w-lg rounded-[var(--fx-radius-lg)] p-6 text-center glass-fx elev-1 motion-fx-rise"
    >
      <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full bg-destructive/10">
        <AlertTriangle className="size-6 text-destructive" aria-hidden />
      </div>
      <h2 className="text-lg font-semibold text-foreground">Something went wrong</h2>
      <p className="mt-2 text-sm text-muted-foreground">{message}</p>
      <div className="mt-6 flex justify-center gap-2">
        <button
          type="button"
          onClick={() => {
            reset?.();
            router.invalidate();
          }}
          className="interactive-fx inline-flex h-9 items-center rounded-[var(--fx-radius-sm)] bg-foreground px-4 text-sm font-medium text-background"
        >
          Try again
        </button>
        <button
          type="button"
          onClick={() => router.history.back()}
          className="interactive-fx inline-flex h-9 items-center rounded-[var(--fx-radius-sm)] border border-border px-4 text-sm font-medium text-foreground"
        >
          Go back
        </button>
      </div>
    </section>
  );
}
