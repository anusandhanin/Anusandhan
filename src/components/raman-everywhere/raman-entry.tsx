/**
 * <RamanEntry> — the universal per-surface "Ask Raman" button.
 *
 * Drop this into ANY surface (Classroom, Reader, Notes, Flashcards,
 * Quiz, Mind Maps, Infographics, Mocks, Hub, Dashboard). It:
 *   1. Publishes the caller's context onto the shared bus so the
 *      floating assistant + deep link already know it.
 *   2. Exposes a small dropdown of surface-appropriate actions.
 *   3. Offers "Open in Ask Raman" — a deep link that carries context.
 *
 * Presentation only: the AI pipelines it drives already exist.
 */
import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Sparkles, ExternalLink, ChevronDown } from "lucide-react";
import { usePublishContext, type UniversalContext } from "@/lib/raman-everywhere/context-bus";
import { runAiAction, type AiActionId } from "@/lib/raman-everywhere/actions";
import { actionsFor, type SurfaceKey } from "@/lib/raman-everywhere/surface-actions";
import { buildRamanDeepLink } from "@/lib/raman-everywhere/deep-link";
import { openRamanAssistant } from "./floating-assistant";

type Props = {
  surface: SurfaceKey;
  context?: Partial<UniversalContext>;
  className?: string;
  compact?: boolean;
  label?: string;
};

export function RamanEntry({ surface, context, className, compact, label = "Ask Raman" }: Props) {
  const [open, setOpen] = useState(false);
  const actions = useMemo(() => actionsFor(surface), [surface]);
  usePublishContext({ surface, ...context });

  const anchor =
    context?.selection ||
    context?.concept?.title ||
    context?.chapter?.title ||
    context?.document?.title ||
    "this";

  const deepLink = buildRamanDeepLink({ surface, ...context });

  return (
    <div className={`relative inline-flex ${className ?? ""}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center gap-1.5 rounded-lg border border-border/60 bg-card/70 px-2.5 ${
          compact ? "py-1 text-xs" : "py-1.5 text-sm"
        } font-medium text-foreground/90 hover:bg-muted/70 transition`}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Sparkles className="size-4 text-primary" aria-hidden />
        {label}
        <ChevronDown className="size-3.5 opacity-70" aria-hidden />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute z-40 top-full right-0 mt-1.5 min-w-[220px] rounded-xl border border-border/60 bg-popover shadow-lg p-1.5"
          onMouseLeave={() => setOpen(false)}
        >
          {actions.map((a, i) => (
            <button
              key={`${a.id}-${i}`}
              role="menuitem"
              type="button"
              onClick={() => {
                const prompt = a.prompt ? a.prompt.replace("{anchor}", anchor) : undefined;
                runAiAction({ action: a.id as AiActionId, input: prompt, context: { surface, ...context } });
                openRamanAssistant();
                setOpen(false);
              }}
              className="w-full text-left px-2.5 py-1.5 rounded-lg text-sm text-foreground/90 hover:bg-muted/70"
            >
              {a.label}
            </button>
          ))}
          <div className="my-1 h-px bg-border/60" />
          <Link
            to={deepLink.to}
            search={deepLink.search as never}
            onClick={() => setOpen(false)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm text-primary hover:bg-muted/70"
          >
            <ExternalLink className="size-4" aria-hidden />
            Open in Ask Raman
          </Link>
        </div>
      )}
    </div>
  );
}
