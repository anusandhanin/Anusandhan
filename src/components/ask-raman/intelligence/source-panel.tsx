import { memo, useState, lazy, Suspense } from "react";
import { ChevronDown, ExternalLink } from "lucide-react";
import { CONTEXT_META, CONFIDENCE_META, type SourceEntry } from "@/lib/ask-raman/intelligence";

export type SourcePanelProps = {
  sources: SourceEntry[];
  defaultOpen?: boolean;
  onToggle?: (open: boolean) => void;
};

// Lazy container so the panel body is only mounted when opened.
const Body = lazy(async () => ({ default: SourceBody }));

function SourceBody({ sources }: { sources: SourceEntry[] }) {
  // Group by kind
  const groups = new Map<string, SourceEntry[]>();
  for (const s of sources) {
    const list = groups.get(s.kind) ?? [];
    list.push(s);
    groups.set(s.kind, list);
  }
  return (
    <div className="mt-3 space-y-3">
      {[...groups.entries()].map(([kind, items]) => {
        const meta = CONTEXT_META[kind as keyof typeof CONTEXT_META];
        return (
          <div key={kind}>
            <div className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground mb-1 flex items-center gap-1.5">
              <span aria-hidden>{meta.icon}</span>{meta.label}
            </div>
            <ul className="space-y-1.5">
              {items.map((s) => {
                const c = CONFIDENCE_META[s.confidence];
                return (
                  <li key={s.id} className="flex items-start gap-2 text-[12.5px] bg-muted/40 hover:bg-muted transition rounded-lg px-2.5 py-1.5">
                    <span className={`mt-1 inline-block size-1.5 rounded-full ${c.dot}`} aria-label={`${c.label} confidence`} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium text-foreground">{s.title}</div>
                      {s.detail && <div className="truncate text-muted-foreground text-[11.5px]">{s.detail}</div>}
                    </div>
                    <span className="text-[10.5px] text-muted-foreground tabular-nums" aria-label="Relevance">{Math.round(s.relevance * 100)}%</span>
                    {s.href && (
                      <a href={s.href} target="_blank" rel="noreferrer" className="text-muted-foreground hover:text-brand" aria-label={`Open ${s.title}`}>
                        <ExternalLink className="size-3.5" />
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

function SourcePanelImpl({ sources, defaultOpen = false, onToggle }: SourcePanelProps) {
  const [open, setOpen] = useState(defaultOpen);
  if (!sources.length) return null;
  const toggle = () => { const next = !open; setOpen(next); onToggle?.(next); };
  return (
    <section className="mt-4 rounded-2xl border border-border/60 bg-card/40 overflow-hidden" aria-label="Sources">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-2 px-3.5 py-2 text-[12.5px] font-semibold text-foreground/80 hover:bg-muted/50 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
      >
        <span className="inline-flex items-center gap-2">
          <span aria-hidden>🔗</span>
          Sources <span className="text-muted-foreground font-normal">· {sources.length}</span>
        </span>
        <ChevronDown className={`size-4 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="px-3.5 pb-3">
          <Suspense fallback={<div className="text-[12px] text-muted-foreground py-2">Loading sources…</div>}>
            <Body sources={sources} />
          </Suspense>
        </div>
      )}
    </section>
  );
}
export const SourcePanel = memo(SourcePanelImpl);
