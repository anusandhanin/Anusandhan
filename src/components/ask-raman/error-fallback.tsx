import { AlertTriangle, RefreshCw, ArrowRight } from "lucide-react";

export type RamanErrorKind =
  | "timeout" | "network" | "upload" | "parse" | "unsupported" | "rate_limit" | "unknown";

const COPY: Record<RamanErrorKind, { title: string; body: string }> = {
  timeout:     { title: "Raman took longer than expected", body: "The answer didn’t arrive in time. Give it another try — usually the second attempt is quick." },
  network:     { title: "You seem to be offline", body: "Check your connection and retry. Your question is preserved." },
  upload:      { title: "That file didn’t upload", body: "The file couldn’t be sent. Try a smaller image or a clearer scan." },
  parse:       { title: "Couldn’t read the file", body: "The document was hard to parse. A clearer photo or a text PDF works best." },
  unsupported: { title: "That file type isn’t supported", body: "Upload an image (JPG, PNG, HEIC) or a PDF and try again." },
  rate_limit:  { title: "Slow down for a moment", body: "You’ve hit the rate limit. Wait a few seconds and try again." },
  unknown:     { title: "Something went sideways", body: "Raman hit an unexpected snag. Retry, or continue with what you have." },
};

export function RamanErrorFallback({
  kind = "unknown",
  detail,
  onRetry,
  onContinue,
  onReport,
}: {
  kind?: RamanErrorKind;
  detail?: string;
  onRetry?: () => void;
  onContinue?: () => void;
  onReport?: () => void;
}) {
  const copy = COPY[kind];
  return (
    <div
      role="alert"
      className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 flex items-start gap-3"
    >
      <div className="size-9 grid place-items-center rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 shrink-0">
        <AlertTriangle className="size-4" aria-hidden />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold text-foreground">{copy.title}</div>
        <div className="mt-0.5 text-[13px] text-muted-foreground">{copy.body}</div>
        {detail && <div className="mt-1 text-[11px] text-muted-foreground/70 truncate" title={detail}>{detail}</div>}
        <div className="mt-3 flex flex-wrap gap-2">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="h-8 px-3 inline-flex items-center gap-1.5 rounded-lg bg-brand text-brand-foreground text-xs font-semibold hover:brightness-110 transition"
            >
              <RefreshCw className="size-3.5" aria-hidden /> Try again
            </button>
          )}
          {onContinue && (
            <button
              type="button"
              onClick={onContinue}
              className="h-8 px-3 inline-flex items-center gap-1.5 rounded-lg bg-muted text-foreground text-xs font-semibold hover:bg-muted/80 transition"
            >
              <ArrowRight className="size-3.5" aria-hidden /> Continue working
            </button>
          )}
          {onReport && (
            <button
              type="button"
              onClick={onReport}
              className="h-8 px-3 inline-flex items-center rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground transition"
            >
              Report issue
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
