/**
 * Settings — Diagnostics (admin only).
 *
 * Renders the Command Center gated on the `admin` role via the existing
 * `has_role` RPC. Non-admins see a plain access notice.
 */

import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ShieldAlert } from "lucide-react";

import { AppShell } from "@/components/site/app-shell";
import { PageCanvas, PageHero, Section, Surface } from "@/components/canvas";
import { DiagnosticsCommandCenter } from "@/components/diagnostics/command-center";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/settings/diagnostics")({
  head: () => ({
    meta: [
      { title: "Diagnostics · Anusandhan" },
      { name: "description", content: "Developer diagnostics for connection, backend, AI and sync." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DiagnosticsPage,
});

function DiagnosticsPage() {
  const gate = useQuery({
    queryKey: ["diagnostics", "gate"],
    queryFn: async () => {
      const { data: userRes } = await supabase.auth.getUser();
      const uid = userRes.user?.id;
      if (!uid) return false;
      const { data, error } = await supabase.rpc("has_role", { _user_id: uid, _role: "admin" });
      if (error) return false;
      return Boolean(data);
    },
    staleTime: 60_000,
  });

  return (
    <AppShell>
      <PageCanvas>
        <PageHero eyebrow="Developer" title="Diagnostics" />
        <Section>
          {gate.isLoading ? (
            <Surface className="p-6 text-sm text-muted-foreground">Checking access…</Surface>
          ) : !gate.data ? (
            <Surface className="p-6 flex items-start gap-3">
              <ShieldAlert className="size-5 text-amber-600 mt-0.5" aria-hidden />
              <div>
                <p className="text-sm font-heading font-bold">Admin access required</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Diagnostics is available to workspace admins only.
                </p>
              </div>
            </Surface>
          ) : (
            <DiagnosticsCommandCenter />
          )}
        </Section>
      </PageCanvas>
    </AppShell>
  );
}
