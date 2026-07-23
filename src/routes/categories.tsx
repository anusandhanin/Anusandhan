import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/categories")({
  head: () => ({
    meta: [
      { title: "Categories — Anusandhan" },
      { name: "description", content: "Browse subjects across school, college, government exams, engineering, medical, languages and skills." },
    ],
  }),
  component: CategoriesPage,
});

function CategoriesPage() {
  const { data = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("categories")
        .select("id, slug, name, description, icon, sort_order")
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
      <main className="max-w-7xl mx-auto px-4 py-16">
        <header className="text-center mb-12">
          <h1 className="font-heading text-4xl font-bold mb-3">All categories</h1>
          <p className="text-muted-foreground max-w-xl mx-auto">Pick a track and we'll guide you chapter by chapter.</p>
        </header>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {data.map((c) => (
            <Link
              key={c.id}
              to="/categories/$slug"
              params={{ slug: c.slug }}
              className="p-6 bg-card border border-border rounded-3xl hover:border-brand hover:shadow-soft transition group"
            >
              <div className="text-4xl mb-4">{c.icon}</div>
              <h2 className="font-heading text-xl font-bold mb-2 group-hover:text-brand transition">{c.name}</h2>
              <p className="text-sm text-muted-foreground">{c.description}</p>
            </Link>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
