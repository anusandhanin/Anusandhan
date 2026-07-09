// Agent Tasks panel — Slice 9 UX surface.
// Shows the user's Running / Queued / Completed / Failed jobs with controls.

import { useMemo } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAgentTasks, type AgentJobRow } from "@/lib/agent-runtime/use-agent-tasks";
import {
  pauseAgentJob, resumeAgentJob, cancelAgentJob, retryAgentJob,
} from "@/lib/agent-runtime/runtime.functions";

const STATUS_VARIANT: Record<AgentJobRow["status"], "default" | "secondary" | "destructive" | "outline"> = {
  queued: "secondary",
  running: "default",
  paused: "outline",
  awaiting_user: "outline",
  completed: "secondary",
  failed: "destructive",
  cancelled: "outline",
};

function elapsed(startedAt: string | null, endedAt: string | null): string {
  if (!startedAt) return "—";
  const end = endedAt ? new Date(endedAt).getTime() : Date.now();
  const s = Math.max(0, Math.round((end - new Date(startedAt).getTime()) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m}m ${s % 60}s` : `${Math.floor(m / 60)}h ${m % 60}m`;
}

export function AgentTasksPanel() {
  const { data: jobs = [], isLoading } = useAgentTasks();
  const qc = useQueryClient();
  const pause = useServerFn(pauseAgentJob);
  const resume = useServerFn(resumeAgentJob);
  const cancel = useServerFn(cancelAgentJob);
  const retry = useServerFn(retryAgentJob);

  const groups = useMemo(() => ({
    running: jobs.filter((j) => j.status === "running" || j.status === "awaiting_user"),
    queued: jobs.filter((j) => j.status === "queued" || j.status === "paused"),
    completed: jobs.filter((j) => j.status === "completed"),
    failed: jobs.filter((j) => j.status === "failed" || j.status === "cancelled"),
  }), [jobs]);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["agent-jobs"] });

  const renderJob = (job: AgentJobRow) => (
    <div key={job.id} className="rounded-md border p-3 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-medium truncate">{job.title}</div>
          <div className="text-xs text-muted-foreground">
            {job.current_step ?? "—"} · step {Math.min(job.current_step_index + 1, job.total_steps)}/{job.total_steps}
            {" · "}elapsed {elapsed(job.started_at, job.completed_at)}
          </div>
        </div>
        <Badge variant={STATUS_VARIANT[job.status]}>{job.status.replace("_", " ")}</Badge>
      </div>
      <Progress value={Number(job.progress) || 0} />
      {job.error?.message ? (
        <div className="text-xs text-destructive">Error: {job.error.message}</div>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        {job.status === "running" && (
          <Button size="sm" variant="outline"
            onClick={async () => { await pause({ data: { id: job.id } }); invalidate(); }}>
            Pause
          </Button>
        )}
        {(job.status === "paused" || job.status === "queued") && (
          <Button size="sm" variant="outline"
            onClick={async () => { await resume({ data: { id: job.id } }); invalidate(); }}>
            Resume
          </Button>
        )}
        {(job.status === "failed" || job.status === "cancelled") && (
          <Button size="sm" variant="outline"
            onClick={async () => { await retry({ data: { id: job.id } }); invalidate(); }}>
            Retry
          </Button>
        )}
        {["queued", "running", "paused", "awaiting_user"].includes(job.status) && (
          <Button size="sm" variant="ghost"
            onClick={async () => { await cancel({ data: { id: job.id } }); invalidate(); }}>
            Cancel
          </Button>
        )}
        {job.output_link && (
          <Button size="sm" variant="link" asChild>
            <a href={job.output_link} target="_blank" rel="noreferrer">Open output</a>
          </Button>
        )}
      </div>
    </div>
  );

  const section = (label: string, rows: AgentJobRow[]) => (
    <div className="space-y-2">
      <div className="text-xs font-semibold uppercase text-muted-foreground">
        {label} <span className="text-muted-foreground/70">({rows.length})</span>
      </div>
      {rows.length === 0
        ? <div className="text-xs text-muted-foreground italic">Nothing here.</div>
        : rows.map(renderJob)}
    </div>
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Agent Tasks</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="text-sm text-muted-foreground">Loading tasks…</div>
        ) : (
          <ScrollArea className="h-[520px] pr-3">
            <div className="space-y-6">
              {section("Running", groups.running)}
              {section("Queued", groups.queued)}
              {section("Completed", groups.completed)}
              {section("Failed / Cancelled", groups.failed)}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}
