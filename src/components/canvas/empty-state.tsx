/**
 * EmptyState — warm, encouraging, illustrated where possible.
 * Never say "no data" / "nothing here" — describe what's next.
 */
import type { ReactNode } from "react";
import { Body, Heading } from "./type";

export function EmptyState({
  title,
  description,
  action,
  illustration,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  illustration?: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-md text-center py-10 space-y-4">
      {illustration && <div className="mx-auto w-24 h-24">{illustration}</div>}
      <Heading>{title}</Heading>
      {description && <Body className="text-canvas-ink/70">{description}</Body>}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}
