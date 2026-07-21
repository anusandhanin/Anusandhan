// Ask Raman — Session Wrap-Up modal. Summarises progress and offers a
// one-click export to Notes.

import { Check, Download, X } from "lucide-react";
import type { StudySession } from "@/lib/ask-raman/study-session";
import type { CoachSnapshot } from "@/lib/ask-raman/coach";

type Props = {
  session: StudySession;
  snapshot: CoachSnapshot;
  concepts: string[];
  resources: string[];
  onExport: () => void;
  onClose: () => void;
};

export function SessionWrapUp({ session, snapshot, concepts, resources, onExport, onClose }: Props) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-background/70 backdrop-blur-sm px-4" role="dialog" aria-modal="true" aria-label="Session summary">
      <div className="w-full max-w-md rounded-3xl border border-border bg-card shadow-xl p-5">
        <div className="flex items-start justify-between mb-3">
          <div>
            <div className="text-[10.5px] font-semibold uppercase tracking-widest text-muted-foreground">Today's progress</div>
            <h2 className="font-heading text-lg font-semibold">{session.durationMin}-min session complete</h2>
          </div>
          <button onClick={onClose} className="size-8 grid place-items-center rounded-full hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40" aria-label="Close"><X className="size-4" /></button>
        </div>

        <div className="grid grid-cols-2 gap-2 mb-3">
          <Stat label="Concepts learned" value={String(concepts.length)} />
          <Stat label="Resources created" value={String(resources.length)} />
          <Stat label="Streak" value={`${snapshot.streak.days}d`} />
          <Stat label="Time left to goal" value={`${snapshot.estMinutesLeft}m`} />
        </div>

        {concepts.length > 0 && (
          <div className="mb-3">
            <div className="text-[10.5px] font-semibold uppercase tracking-widest text-muted-foreground mb-1">Concepts</div>
            <ul className="text-[12.5px] space-y-1">
              {concepts.slice(0, 6).map((c) => (
                <li key={c} className="inline-flex items-center gap-1.5"><Check className="size-3.5 text-emerald-600" /> {c}</li>
              ))}
            </ul>
          </div>
        )}

        {snapshot.revisionDue.length > 0 && (
          <div className="mb-3">
            <div className="text-[10.5px] font-semibold uppercase tracking-widest text-muted-foreground mb-1">Suggested next session</div>
            <p className="text-[12.5px]">Revisit <span className="font-medium">{snapshot.revisionDue[0].title}</span> tomorrow for a quick review.</p>
          </div>
        )}

        <div className="flex items-center gap-2">
          <button onClick={onExport} className="flex-1 h-10 rounded-xl bg-foreground text-background text-sm font-semibold inline-flex items-center justify-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
            <Download className="size-4" /> Export to Notes
          </button>
          <button onClick={onClose} className="h-10 px-4 rounded-xl bg-muted text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">Done</button>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border/60 bg-background/60 px-2.5 py-2">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="text-base font-semibold tabular-nums">{value}</div>
    </div>
  );
}
