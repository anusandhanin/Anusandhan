// React hook: reactive view of the current user's agent jobs, backed by
// tanstack-query + Supabase realtime.

import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { listAgentJobs } from "@/lib/agent-runtime/runtime.functions";

export type AgentJobRow = {
  id: string;
  workflow: string;
  title: string;
  status:
    | "queued" | "running" | "paused" | "completed"
    | "failed" | "cancelled" | "awaiting_user";
  current_step: string | null;
  current_step_index: number;
  total_steps: number;
  progress: number;
  output_link: string | null;
  error: { message?: string; step?: string } | null;
  started_at: string | null;
  completed_at: string | null;
  eta: string | null;
  created_at: string;
  updated_at: string;
};

export function useAgentTasks(status?: AgentJobRow["status"][]) {
  const list = useServerFn(listAgentJobs);
  const qc = useQueryClient();
  const key = ["agent-jobs", status ?? "all"];

  const query = useQuery({
    queryKey: key,
    queryFn: () => list({ data: { status } }) as Promise<AgentJobRow[]>,
    staleTime: 5_000,
    refetchInterval: (q) => {
      const rows = (q.state.data as AgentJobRow[] | undefined) ?? [];
      return rows.some((r) => r.status === "queued" || r.status === "running")
        ? 4_000 : false;
    },
  });

  // Realtime invalidation when any of the user's rows change.
  useEffect(() => {
    const channel = supabase
      .channel("agent_jobs_stream")
      .on("postgres_changes",
        { event: "*", schema: "public", table: "agent_jobs" },
        () => { qc.invalidateQueries({ queryKey: ["agent-jobs"] }); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [qc]);

  return query;
}
