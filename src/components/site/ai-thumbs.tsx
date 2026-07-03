import { useState } from "react";
import { ThumbsUp, ThumbsDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

type Surface = "raman" | "quiz" | "pdf" | "notes" | "flashcards" | "planner" | "other";

/**
 * Compact 👍/👎 rating control for any AI-generated response.
 * Drop it under a Raman answer, a quiz explanation, a generated note, etc.
 */
export function AIThumbs({
  surface,
  refId,
  className,
  size = "sm",
}: {
  surface: Surface;
  refId?: string | null;
  className?: string;
  size?: "sm" | "md";
}) {
  const { user } = useAuth();
  const [rating, setRating] = useState<-1 | 1 | 0>(0);
  const [busy, setBusy] = useState(false);
  const [showReason, setShowReason] = useState(false);
  const [reason, setReason] = useState("");
  const dim = size === "md" ? "size-4" : "size-3.5";

  if (!user) return null;

  async function send(value: -1 | 1, reasonText?: string) {
    setBusy(true);
    const { error } = await supabase.from("ai_response_ratings").insert({
      user_id: user!.id,
      surface,
      ref_id: refId ?? null,
      rating: value,
      reason: reasonText?.trim() || null,
    });
    setBusy(false);
    if (error) {
      toast.error("Couldn't save rating");
      return;
    }
    setRating(value);
    if (value === 1) toast.success("Thanks — glad it helped");
    if (value === -1 && !reasonText) setShowReason(true);
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-2 text-xs", className)}>
      <span className="text-muted-foreground">Helpful?</span>
      <button
        type="button"
        onClick={() => send(1)}
        disabled={busy || rating !== 0}
        aria-label="Mark response as helpful"
        aria-pressed={rating === 1}
        className={cn(
          "inline-flex h-7 w-7 items-center justify-center rounded-full border transition",
          rating === 1
            ? "border-emerald-500 bg-emerald-500/10 text-emerald-600"
            : "border-border text-muted-foreground hover:text-foreground",
        )}
      >
        {busy && rating === 0 ? <Loader2 className={cn(dim, "animate-spin")} /> : <ThumbsUp className={dim} />}
      </button>
      <button
        type="button"
        onClick={() => send(-1)}
        disabled={busy || rating !== 0}
        aria-label="Mark response as not helpful"
        aria-pressed={rating === -1}
        className={cn(
          "inline-flex h-7 w-7 items-center justify-center rounded-full border transition",
          rating === -1
            ? "border-red-500 bg-red-500/10 text-red-600"
            : "border-border text-muted-foreground hover:text-foreground",
        )}
      >
        <ThumbsDown className={dim} />
      </button>

      {showReason && rating === -1 && (
        <form
          className="ml-1 flex items-center gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            void send(-1, reason);
            setShowReason(false);
          }}
        >
          <input
            autoFocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="What was off? (optional)"
            className="h-7 w-48 rounded-full border border-border bg-background px-3 text-xs outline-none focus:border-brand"
            maxLength={280}
          />
          <button type="submit" className="text-xs font-medium text-brand hover:underline">
            Send
          </button>
        </form>
      )}
    </div>
  );
}
