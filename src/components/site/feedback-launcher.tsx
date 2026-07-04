import { useState } from "react";
import { useLocation } from "@tanstack/react-router";
import { MessageSquarePlus, Bug, Lightbulb, Star, Sparkles, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Kind = "bug" | "feature" | "rating" | "improvement" | "other";

const KINDS: { id: Kind; label: string; icon: any; hint: string }[] = [
  { id: "bug", label: "Report bug", icon: Bug, hint: "Something is broken or unexpected" },
  { id: "feature", label: "Suggest feature", icon: Lightbulb, hint: "An idea to make Anusandhan better" },
  { id: "rating", label: "Rate experience", icon: Star, hint: "Tell us how it feels overall" },
  { id: "improvement", label: "Improvement", icon: Sparkles, hint: "Polish an existing flow" },
];

export function FeedbackLauncher() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind>("bug");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [rating, setRating] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);

  if (!user) return null;

  async function submit() {
    if (!message.trim()) {
      toast.error("Please add a short description");
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.from("beta_feedback").insert({
      user_id: user!.id,
      kind,
      subject: subject.trim() || null,
      message: message.trim(),
      rating: kind === "rating" && rating > 0 ? rating : null,
      route: pathname,
      user_agent: typeof navigator !== "undefined" ? navigator.userAgent : null,
      metadata: { viewport: typeof window !== "undefined" ? `${window.innerWidth}x${window.innerHeight}` : null },
    });
    setSubmitting(false);
    if (error) {
      toast.error("Couldn't send feedback", { description: error.message });
      return;
    }
    toast.success("Thanks! Your feedback helps us improve.");
    setOpen(false);
    setSubject("");
    setMessage("");
    setRating(0);
    setKind("bug");
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Send beta feedback"
        className="fixed right-4 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-40 flex h-12 w-12 items-center justify-center rounded-full bg-brand text-brand-foreground shadow-lg shadow-brand/30 transition duration-150 hover:scale-105 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 motion-reduce:transition-none motion-reduce:hover:scale-100 lg:bottom-6"
      >
        <MessageSquarePlus className="size-5" />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="size-4 text-brand" /> Beta feedback
            </DialogTitle>
            <DialogDescription>
              Anusandhan is in beta. Your reports go straight to the team.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {KINDS.map((k) => {
              const active = kind === k.id;
              return (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setKind(k.id)}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-xl border p-3 text-xs font-medium transition",
                    active
                      ? "border-brand bg-brand-soft text-brand"
                      : "border-border bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  <k.icon className="size-4" />
                  <span>{k.label}</span>
                </button>
              );
            })}
          </div>

          {kind === "rating" && (
            <div className="flex items-center gap-1" role="radiogroup" aria-label="Overall rating">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={rating === n}
                  aria-label={`${n} star${n > 1 ? "s" : ""}`}
                  onClick={() => setRating(n)}
                  className="p-1"
                >
                  <Star className={cn("size-6", n <= rating ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground")} />
                </button>
              ))}
            </div>
          )}

          <Input
            placeholder="Subject (optional)"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            maxLength={120}
          />
          <Textarea
            placeholder={
              kind === "bug"
                ? "What happened? What did you expect instead?"
                : kind === "feature"
                ? "Describe the feature and why it would help you learn."
                : "Tell us more…"
            }
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={5}
            maxLength={2000}
          />

          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="truncate">Sending from {pathname}</span>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setOpen(false)} disabled={submitting}>
                <X className="size-4" /> Cancel
              </Button>
              <Button size="sm" onClick={submit} disabled={submitting || !message.trim()}>
                {submitting ? <Loader2 className="size-4 animate-spin" /> : "Send feedback"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
