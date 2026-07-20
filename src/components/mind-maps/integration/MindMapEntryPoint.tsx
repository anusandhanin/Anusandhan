/**
 * Mind Maps — universal entry-point component.
 *
 * Drop this into any surface (chapter panel, note card, concept page,
 * quiz result, empty state, exam-hub row) to get a context-aware CTA:
 *   - "Open Mind Map"        if a map exists for this context
 *   - "Continue Previous Map" if a session is in progress
 *   - "Generate Mind Map"    otherwise
 *
 * Zero mind-map editor code is pulled in; the CTA only navigates.
 */
import { useNavigate } from "@tanstack/react-router";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Network, Sparkles, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  findMapFor,
  openMindMap,
  generateMindMap,
  type MindMapContext,
} from "@/lib/mind-maps/integration";

export interface MindMapEntryPointProps {
  context: MindMapContext;
  /** Visual variant of the button. */
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
  /** Hide the icon (useful in dense toolbars). */
  hideIcon?: boolean;
  /** Force the label ("Visual Learning" etc). Overrides auto label. */
  label?: string;
}

export function MindMapEntryPoint({
  context,
  variant = "outline",
  size = "sm",
  className,
  hideIcon,
  label,
}: MindMapEntryPointProps) {
  const navigate = useNavigate();
  const existing = findMapFor(context);

  const auto = existing ? "Open Mind Map" : "Generate Mind Map";
  const Icon = existing ? Network : Sparkles;

  return (
    <Button
      variant={variant}
      size={size}
      className={cn("gap-2", className)}
      onClick={() => {
        const ctx = { ...context, sourceSurface: context.sourceSurface };
        if (existing) openMindMap({ navigate }, { ...ctx, nodeId: context.nodeId });
        else generateMindMap({ navigate }, ctx);
      }}
      aria-label={label ?? auto}
    >
      {!hideIcon && <Icon className="h-4 w-4" aria-hidden />}
      <span>{label ?? auto}</span>
    </Button>
  );
}

/** Small ghost link ("Visualize as Mind Map") for inline placements. */
export function MindMapInlineLink({
  context,
  label = "Visualize as Mind Map",
  className,
}: {
  context: MindMapContext;
  label?: string;
  className?: string;
}) {
  const navigate = useNavigate();
  const existing = findMapFor(context);
  return (
    <button
      type="button"
      onClick={() =>
        existing
          ? openMindMap({ navigate }, context)
          : generateMindMap({ navigate }, context)
      }
      className={cn(
        "inline-flex items-center gap-1.5 text-sm font-medium text-foreground/80 hover:text-foreground underline-offset-4 hover:underline",
        className,
      )}
    >
      <Play className="h-3.5 w-3.5" aria-hidden />
      {label}
    </button>
  );
}
