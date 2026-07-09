// Readiness projection — turns the student's overall readiness (from
// student-intelligence) plus historical cutoffs (exam_cutoffs) into
// expected score, percentile, and cutoff-clearance probability.

import { useQuery } from "@tanstack/react-query";
import { Gauge, Percent, Trophy } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useStudentIntelligence } from "@/lib/student-intelligence";
import { projectReadiness, type CutoffRow } from "@/lib/exam-hub/readiness";

export function ReadinessProjectionPanel({ examDbId }: { examDbId: string | null }) {
  const { data: si } = useStudentIntelligence();
  const { data: cutoffs = [] } = useQuery({
    queryKey: ["exam-cutoffs", examDbId],
    enabled: !!examDbId,
    queryFn: async (): Promise<CutoffRow[]> => {
      const { data, error } = await supabase
        .from("exam_cutoffs")
        .select("year, category, cutoff_marks, cutoff_percentile")
        .eq("exam_id", examDbId!)
        .order("year", { ascending: false })
        .limit(20);
      if (error) throw error;
      return (data ?? []) as CutoffRow[];
    },
  });

  const readiness = si?.performance?.exam_readiness ?? 0;
  const retention = si?.performance?.retention_score ?? 0.7;
  const projection = projectReadiness(readiness, cutoffs, { retentionScore: retention });

  const probPct = Math.round(projection.cutoffClearanceProb * 100);
  const probTone =
    probPct >= 75 ? "text-emerald-600 bg-emerald-500/10 border-emerald-500/30"
    : probPct >= 50 ? "text-amber-600 bg-amber-500/10 border-amber-500/30"
    : "text-rose-600 bg-rose-500/10 border-rose-500/30";

  return (
    <section className="rounded-3xl border border-border/70 bg-card p-5 space-y-4">
      <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest font-bold text-muted-foreground">
        <Gauge className="size-3.5 text-primary" /> Readiness projection
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Stat icon={Gauge} label="Expected score" value={`${projection.expectedScore}%`} sub="of exam max" />
        <Stat icon={Percent} label="Expected percentile" value={projection.expectedPercentile} sub="rank estimate" />
        <Stat icon={Trophy} label="Cutoff clearance" value={`${probPct}%`}
          sub={projection.usedCutoff != null ? `vs cutoff ${projection.usedCutoff}` : "no cutoff data"} />
      </div>

      <div className={`rounded-xl border px-4 py-3 text-sm font-medium ${probTone}`}>
        {projection.narrative}
      </div>

      {!cutoffs.length && (
        <p className="text-xs text-muted-foreground">
          Add historical cutoffs to sharpen this projection. Until then, cutoff clearance uses a neutral baseline.
        </p>
      )}
    </section>
  );
}

function Stat({ icon: Icon, label, value, sub }: { icon: any; label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="rounded-2xl border border-border/60 bg-muted/20 p-4">
      <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest font-bold text-muted-foreground">
        <Icon className="size-3.5 text-primary" /> {label}
      </div>
      <div className="mt-2 text-2xl font-bold tabular-nums leading-none">{value}</div>
      {sub && <div className="mt-1 text-[11px] text-muted-foreground">{sub}</div>}
    </div>
  );
}
