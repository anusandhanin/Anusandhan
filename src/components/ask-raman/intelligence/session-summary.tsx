import { memo, useState } from "react";
import { BookMarked, NotebookPen, Sparkles } from "lucide-react";

export type SessionSummaryProps = {
  topics: string[];
  concepts: string[];
  formulas?: string[];
  misconceptions?: string[];
  nextSteps: string[];
  onSaveNotes: () => void;
  onSaveMemory: () => void;
  onGenerateRevision: () => void;
};

function SessionSummaryImpl(props: SessionSummaryProps) {
  const { topics, concepts, formulas = [], misconceptions = [], nextSteps } = props;
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;

  return (
    <section className="mt-6 rounded-3xl border border-border/60 bg-card/60 px-5 py-5" aria-label="Today's learning summary">
      <header className="flex items-center gap-2 mb-3">
        <Sparkles className="size-4 text-brand" />
        <h3 className="font-heading text-[16px] font-semibold">Today's Learning Summary</h3>
        <button onClick={() => setDismissed(true)} className="ml-auto text-[11px] text-muted-foreground hover:text-foreground">Dismiss</button>
      </header>
      <div className="grid sm:grid-cols-2 gap-3 text-[12.5px]">
        <Group title="Topics covered" items={topics} />
        <Group title="Key concepts" items={concepts} />
        {formulas.length > 0 && <Group title="Formulas" items={formulas} mono />}
        {misconceptions.length > 0 && <Group title="Cleared up" items={misconceptions} />}
      </div>
      {nextSteps.length > 0 && (
        <div className="mt-3">
          <div className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Recommended next steps</div>
          <ul className="list-disc pl-4 space-y-0.5 text-foreground/80 text-[12.5px]">
            {nextSteps.map((s, i) => <li key={i}>{s}</li>)}
          </ul>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={props.onSaveNotes} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-brand text-brand-foreground text-[12px] font-semibold hover:opacity-90 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
          <NotebookPen className="size-3.5" /> Save to Notes
        </button>
        <button onClick={props.onSaveMemory} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-muted hover:bg-brand-soft hover:text-brand text-[12px] font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
          <BookMarked className="size-3.5" /> Save to Learning Memory
        </button>
        <button onClick={props.onGenerateRevision} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-muted hover:bg-brand-soft hover:text-brand text-[12px] font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
          <Sparkles className="size-3.5" /> Generate Revision Sheet
        </button>
      </div>
    </section>
  );
}

function Group({ title, items, mono }: { title: string; items: string[]; mono?: boolean }) {
  if (!items.length) return null;
  return (
    <div>
      <div className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground mb-1">{title}</div>
      <ul className="space-y-0.5 text-foreground/85">
        {items.slice(0, 6).map((it, i) => (
          <li key={i} className={mono ? "font-mono text-[12px]" : ""}>{it}</li>
        ))}
      </ul>
    </div>
  );
}

export const SessionSummary = memo(SessionSummaryImpl);
