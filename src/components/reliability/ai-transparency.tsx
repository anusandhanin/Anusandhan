/**
 * AITransparency — small badge shown alongside AI-generated content.
 *
 * Reveals model, generation time, confidence, and generated/updated
 * timestamps in a popover. Any AI surface can adopt it by passing
 * whatever metadata it has — all fields are optional.
 */

import { Sparkles, Info } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export interface AITransparencyProps {
  model?: string;
  generatedAt?: number | string | Date;
  updatedAt?: number | string | Date;
  durationMs?: number;
  confidence?: number; // 0..1
  regenerationCount?: number;
  className?: string;
}

function toDate(v?: number | string | Date): Date | undefined {
  if (v == null) return undefined;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isFinite(d.getTime()) ? d : undefined;
}

export function AITransparencyBadge(props: AITransparencyProps) {
  const generated = toDate(props.generatedAt);
  const updated = toDate(props.updatedAt);
  const confidencePct = props.confidence != null ? Math.round(props.confidence * 100) : null;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={`inline-flex items-center gap-1 rounded-full border border-border/60 bg-muted/40 px-2 py-0.5 text-[10px] text-muted-foreground hover:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${props.className ?? ""}`}
          aria-label="AI transparency details"
        >
          <Sparkles className="size-3" aria-hidden />
          <span>AI</span>
          <Info className="size-3 opacity-60" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent side="bottom" align="start" className="w-64 text-xs space-y-1.5">
        <div className="font-heading font-bold text-sm">About this content</div>
        {props.model ? (
          <Row label="Model" value={props.model} />
        ) : null}
        {generated ? (
          <Row label="Generated" value={formatDistanceToNow(generated, { addSuffix: true })} />
        ) : null}
        {updated && (!generated || updated.getTime() !== generated.getTime()) ? (
          <Row label="Updated" value={formatDistanceToNow(updated, { addSuffix: true })} />
        ) : null}
        {props.durationMs != null ? (
          <Row label="Generation time" value={`${(props.durationMs / 1000).toFixed(1)}s`} />
        ) : null}
        {confidencePct != null ? (
          <Row label="Confidence" value={`${confidencePct}%`} />
        ) : null}
        {props.regenerationCount != null ? (
          <Row label="Regenerations" value={String(props.regenerationCount)} />
        ) : null}
        <p className="text-[10px] text-muted-foreground pt-1 border-t border-border/60">
          AI can make mistakes. Cross-check important facts.
        </p>
      </PopoverContent>
    </Popover>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-foreground">{value}</span>
    </div>
  );
}
