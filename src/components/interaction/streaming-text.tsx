/**
 * Interaction System — StreamingText
 *
 * Wraps a chunk of text/markdown that grows during a stream so newly
 * appended runs fade in instead of snapping. Consumers pass the
 * incrementally-updated string; the component splits on the running
 * length so only the delta animates. Existing rendered content never
 * re-mounts (no scroll jumps, no reflow). Honors reduced motion by
 * skipping the fade utility.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export function StreamingText({
  text,
  className,
  as: Tag = "span",
  children,
}: {
  text: string;
  className?: string;
  as?: "span" | "div" | "p";
  /** Optional custom renderer for the full text (e.g. markdown). */
  children?: (full: string) => ReactNode;
}) {
  const prev = useRef("");
  const before = prev.current && text.startsWith(prev.current) ? prev.current : "";
  const delta = text.slice(before.length);
  useEffect(() => {
    prev.current = text;
  }, [text]);

  if (children) return <Tag className={className}>{children(text)}</Tag>;
  return (
    <Tag className={className}>
      {before ? <span>{before}</span> : null}
      {delta ? (
        <span
          key={before.length}
          className={cn("motion-fx-fade")}
          style={{ animationDuration: "160ms" }}
        >
          {delta}
        </span>
      ) : null}
    </Tag>
  );
}
