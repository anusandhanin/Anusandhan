/**
 * Mind Maps V4 — Node action menu.
 *
 * Contextual grid of learning surfaces for a single node. Renders as a
 * shadcn Popover so it works inside the canvas without stealing focus.
 */

import { Link } from "@tanstack/react-router";
import * as Icons from "lucide-react";
import { actionsFor, type NodeActionContext } from "@/lib/mind-maps/v4/node-actions";

interface NodeActionMenuProps {
  ctx: NodeActionContext;
  onClose?: () => void;
  columns?: 2 | 3;
}

export function NodeActionMenu({ ctx, onClose, columns = 3 }: NodeActionMenuProps) {
  const actions = actionsFor(ctx);
  const cols = columns === 3 ? "grid-cols-3" : "grid-cols-2";

  return (
    <div className="w-[320px] rounded-2xl border border-border/60 bg-card p-3 shadow-lg">
      <div className="mb-2 px-1">
        <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Take this concept to
        </div>
        <div className="mt-0.5 truncate text-sm font-semibold text-foreground">{ctx.topic}</div>
      </div>
      <div className={`grid gap-1.5 ${cols}`}>
        {actions.map((action) => {
          const IconComp = (Icons as unknown as Record<string, React.FC<{ className?: string }>>)[action.icon] ?? Icons.Circle;
          return (
            <Link
              key={action.id}
              to={action.toHref(ctx)}
              onClick={onClose}
              className="group flex min-h-[76px] flex-col items-center justify-center gap-1 rounded-xl border border-transparent bg-muted/40 px-2 py-2 text-center text-[11px] font-medium text-foreground/85 transition-all hover:-translate-y-0.5 hover:border-border hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={`${action.label} — ${action.hint}`}
            >
              <IconComp className="size-4 text-foreground/70 transition-colors group-hover:text-foreground" />
              <span className="leading-tight">{action.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
