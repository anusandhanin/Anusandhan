import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Bookmark } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/bookmarks")({
  head: () => ({ meta: [{ title: "Bookmarks — Anusandhan" }] }),
  component: Bookmarks,
});

function Bookmarks() {
  const { user } = useAuth();
  const { data = [] } = useQuery({
    queryKey: ["bookmarks", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bookmarks")
        .select("id, questions(question, explanation)")
        .eq("user_id", user!.id);
      if (error) throw error;
      return data;
    },
  });
  return (
    <AppShell>
      <h1 className="font-heading text-3xl font-bold mb-2">Bookmarks</h1>
      <p className="text-muted-foreground mb-6">Questions you've saved to revisit.</p>
      {data.length === 0 ? (
        <div className="bg-card border border-border rounded-3xl p-12 text-center">
          <Bookmark className="size-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground text-sm">No bookmarks yet. Tap the bookmark icon on any question to save it.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {data.map((b: any) => (
            <div key={b.id} className="p-5 bg-card border border-border rounded-2xl">
              <p className="font-medium mb-2">{b.questions?.question}</p>
              {b.questions?.explanation && <p className="text-sm text-muted-foreground">{b.questions.explanation}</p>}
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
