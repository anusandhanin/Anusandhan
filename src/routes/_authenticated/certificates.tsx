import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Trophy, Download, Sparkles } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/certificates")({
  head: () => ({ meta: [{ title: "Certificates — Anusandhan" }] }),
  component: Certificates,
});

function Certificates() {
  const { user } = useAuth();

  const { data: certs = [] } = useQuery({
    queryKey: ["certificates", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("certificates")
        .select("*")
        .eq("user_id", user!.id)
        .order("issued_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  return (
    <AppShell>
      <header className="mb-6 flex items-center gap-3">
        <div className="size-12 rounded-2xl bg-brand-soft text-brand grid place-items-center">
          <Trophy className="size-6" />
        </div>
        <div>
          <h1 className="font-heading text-3xl font-bold">Certificates</h1>
          <p className="text-muted-foreground text-sm">Verifiable proof of what you've mastered.</p>
        </div>
      </header>

      {certs.length === 0 ? (
        <div className="bg-card border border-dashed border-border rounded-3xl p-12 text-center">
          <Sparkles className="size-12 mx-auto text-brand mb-3" />
          <h3 className="font-heading text-xl font-bold mb-2">No certificates yet</h3>
          <p className="text-sm text-muted-foreground max-w-sm mx-auto">
            Complete a learning track or earn a top score on a category to receive your first certificate.
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-6">
          {certs.map((c) => (
            <article
              key={c.id}
              className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand via-brand/90 to-brand/70 text-brand-foreground p-8 shadow-xl"
            >
              <div className="absolute -top-10 -right-10 size-40 rounded-full bg-brand-foreground/10" />
              <div className="absolute -bottom-12 -left-12 size-44 rounded-full bg-brand-foreground/5" />
              <div className="relative">
                <div className="text-[10px] uppercase tracking-[0.3em] opacity-70 font-bold">Anusandhan Certificate</div>
                <h2 className="font-heading text-2xl font-bold mt-3 leading-tight">{c.title}</h2>
                {c.subtitle && <p className="text-sm opacity-80 mt-1">{c.subtitle}</p>}
                <div className="mt-8 flex items-end justify-between">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider opacity-70 font-semibold">Serial</div>
                    <div className="font-mono text-sm font-bold">{c.serial}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] uppercase tracking-wider opacity-70 font-semibold">Issued</div>
                    <div className="text-sm font-bold">{new Date(c.issued_at).toLocaleDateString()}</div>
                  </div>
                </div>
                <button className="mt-6 w-full py-2.5 bg-brand-foreground text-brand rounded-xl font-bold text-sm flex items-center justify-center gap-2 hover:opacity-90 transition">
                  <Download className="size-4" /> Download PDF
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </AppShell>
  );
}
