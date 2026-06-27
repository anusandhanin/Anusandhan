import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";

export const Route = createFileRoute("/terms")({
  head: () => ({ meta: [{ title: "Terms of Service — Anusandhan" }, { name: "description", content: "The terms that govern your use of Anusandhan." }] }),
  component: () => (
    <div className="min-h-screen bg-surface">
      <SiteHeader />
      <main className="max-w-3xl mx-auto px-4 py-16">
        <h1 className="font-heading text-4xl font-bold mb-4">Terms of Service</h1>
        <p className="text-muted-foreground">Last updated: {new Date().toLocaleDateString()}</p>
        <section className="mt-6 space-y-4 text-muted-foreground leading-relaxed">
          <p>By using Anusandhan you agree to use the platform for personal educational purposes, follow our community guidelines, and respect copyright on all content.</p>
          <h2 className="text-foreground font-heading text-xl font-bold mt-6">Accounts</h2>
          <p>You are responsible for keeping your credentials secure. We may suspend accounts that violate these terms.</p>
          <h2 className="text-foreground font-heading text-xl font-bold mt-6">Content</h2>
          <p>Anusandhan content is provided for learning. Do not redistribute without permission.</p>
          <h2 className="text-foreground font-heading text-xl font-bold mt-6">Liability</h2>
          <p>The service is provided "as is" without warranty. Anusandhan is not liable for indirect damages.</p>
        </section>
      </main>
      <SiteFooter />
    </div>
  ),
});
