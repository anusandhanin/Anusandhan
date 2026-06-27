import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";

export const Route = createFileRoute("/contact")({
  head: () => ({ meta: [{ title: "Contact — Anusandhan" }, { name: "description", content: "Get in touch with the Anusandhan team." }] }),
  component: ContactPage,
});

function ContactPage() {
  const [sending, setSending] = useState(false);
  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setTimeout(() => {
      setSending(false);
      toast.success("Thanks! We'll get back to you soon.");
      (e.target as HTMLFormElement).reset();
    }, 600);
  };
  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader />
      <main className="max-w-xl mx-auto px-4 py-16">
        <h1 className="font-heading text-4xl font-bold mb-2">Contact us</h1>
        <p className="text-muted-foreground mb-8">Questions, partnerships, or feedback — we'd love to hear from you.</p>
        <form onSubmit={onSubmit} className="space-y-3 bg-card border border-border rounded-3xl p-6">
          <input required name="name" placeholder="Your name" className="w-full px-4 py-3 bg-background border border-input rounded-xl" />
          <input required type="email" name="email" placeholder="you@email.com" className="w-full px-4 py-3 bg-background border border-input rounded-xl" />
          <textarea required name="message" placeholder="How can we help?" rows={5} className="w-full px-4 py-3 bg-background border border-input rounded-xl resize-none" />
          <button type="submit" disabled={sending} className="w-full py-3 bg-brand text-brand-foreground font-semibold rounded-xl shadow-brand disabled:opacity-50">
            {sending ? "Sending…" : "Send message"}
          </button>
        </form>
      </main>
      <SiteFooter />
    </div>
  );
}
