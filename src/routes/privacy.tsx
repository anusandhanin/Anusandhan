import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";

export const Route = createFileRoute("/privacy")({
  head: () => ({ meta: [{ title: "Privacy Policy — Anusandhan" }, { name: "description", content: "How Anusandhan collects, uses, and protects your data." }] }),
  component: () => (
    <div className="min-h-screen bg-surface">
      <SiteHeader />
      <main className="max-w-3xl mx-auto px-4 py-16 prose prose-slate">
        <h1 className="font-heading text-4xl font-bold mb-4">Privacy Policy</h1>
        <p className="text-muted-foreground">Last updated: {new Date().toLocaleDateString()}</p>
        <section className="mt-6 space-y-4 text-muted-foreground leading-relaxed">
          <p>Anusandhan respects your privacy. This page summarizes what data we collect and how we use it.</p>
          <h2 className="text-foreground font-heading text-xl font-bold mt-6">Data we collect</h2>
          <p>Account info (email, name, avatar) and your study activity (quiz attempts, bookmarks, streaks) to power your dashboard and progress tracking.</p>
          <h2 className="text-foreground font-heading text-xl font-bold mt-6">How we use it</h2>
          <p>To personalize learning, surface relevant content, and improve the platform. We never sell your data.</p>
          <h2 className="text-foreground font-heading text-xl font-bold mt-6">Contact</h2>
          <p>Questions? Reach us via the contact page.</p>
        </section>
      </main>
      <SiteFooter />
    </div>
  ),
});
