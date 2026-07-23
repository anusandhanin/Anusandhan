import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, BookOpen } from "lucide-react";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/categories/$slug")({
  head: ({ params }) => ({
    meta: [
      { title: `${params.slug.replace(/-/g, " ")} — Anusandhan` },
      { name: "description", content: `Subjects and chapters in ${params.slug.replace(/-/g, " ")}.` },
    ],
  }),
  component: CategoryDetail,
});

function CategoryDetail() {
  const { slug } = useParams({ from: "/categories/$slug" });

  const { data: category } = useQuery({
    queryKey: ["category", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("categories")
        .select("id, slug, name, description, icon")
        .eq("slug", slug)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    staleTime: 30 * 60_000,
    gcTime: 60 * 60_000,
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects", category?.id],
    enabled: !!category?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("subjects")
        .select("id, name, description, icon, sort_order")
        .eq("category_id", category!.id)
        .order("sort_order");
      if (error) throw error;
      return data;
    },
    staleTime: 30 * 60_000,
    gcTime: 60 * 60_000,
  });


  return (
    <div className="min-h-dvh bg-surface">
      <SiteHeader />
      <main className="max-w-7xl mx-auto px-4 py-12">
        <Link to="/categories" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6">
          <ArrowLeft className="size-4" /> All categories
        </Link>
        <header className="mb-10">
          <div className="text-5xl mb-3">{category?.icon}</div>
          <h1 className="font-heading text-4xl font-bold mb-2">{category?.name ?? "Category"}</h1>
          <p className="text-muted-foreground max-w-2xl">{category?.description}</p>
        </header>

        {subjects.length === 0 ? (
          <div className="bg-card border border-border rounded-3xl p-12 text-center">
            <BookOpen className="size-10 text-muted-foreground mx-auto mb-3" />
            <h2 className="font-heading text-xl font-bold mb-1">Subjects coming soon</h2>
            <p className="text-muted-foreground text-sm">An admin can add subjects to this category from the admin panel.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {subjects.map((s) => (
              <div key={s.id} className="p-6 bg-card border border-border rounded-3xl hover:border-brand transition">
                <div className="text-3xl mb-3">{s.icon ?? "📘"}</div>
                <h3 className="font-heading text-lg font-bold mb-1">{s.name}</h3>
                <p className="text-sm text-muted-foreground">{s.description}</p>
              </div>
            ))}
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
