/**
 * RC4 — Universal AI Action Bar.
 *
 * Drop this into any workspace to expose the same set of AI actions
 * with identical spacing, icons and behaviour. Consumers pass a
 * partial UniversalContext (e.g. current chapter or selection) that
 * gets merged with whatever the surface has already published.
 */

import { AI_ACTIONS, runAiAction, type AiActionId } from "@/lib/raman-everywhere/actions";
import type { UniversalContext } from "@/lib/raman-everywhere/context-bus";
import { openRamanAssistant } from "./floating-assistant";

type Props = {
  context?: Partial<UniversalContext>;
  exclude?: AiActionId[];
  className?: string;
  compact?: boolean;
};

export function AIActionBar({ context, exclude, className, compact }: Props) {
  const actions = AI_ACTIONS.filter((a) => !exclude?.includes(a.id));
  return (
    <div
      role="toolbar"
      aria-label="AI actions"
      className={`flex flex-wrap items-center gap-1.5 rounded-xl border border-border/60 bg-card/60 p-1.5 ${className ?? ""}`}
    >
      {actions.map((a) => {
        const Icon = a.icon;
        return (
          <button
            key={a.id}
            type="button"
            title={a.description + (a.shortcut ? ` (${a.shortcut})` : "")}
            onClick={() => {
              runAiAction({ action: a.id, context });
              openRamanAssistant();
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 ${compact ? "py-1 text-xs" : "py-1.5 text-sm"} font-medium text-muted-foreground hover:text-foreground hover:bg-muted/70 transition`}
          >
            <Icon className="size-4" aria-hidden="true" />
            <span className={compact ? "hidden sm:inline" : ""}>{a.label}</span>
          </button>
        );
      })}
    </div>
  );
}
