/**
 * Section — the rhythm unit of the canvas.
 * Optional eyebrow + heading, then children. Separation is whitespace,
 * never a border. Follows the 8/16/24 spacing scale.
 */
import type { ReactNode } from "react";
import { Eyebrow } from "./eyebrow";
import { Heading } from "./type";

export function Section({
  eyebrow,
  title,
  aside,
  children,
  className = "",
}: {
  eyebrow?: string;
  title?: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const hasHeader = eyebrow || title || aside;
  return (
    <section aria-label={title ?? eyebrow} className={`space-y-4 ${className}`}>
      {hasHeader && (
        <header className="flex items-end justify-between gap-4">
          <div className="min-w-0 space-y-1">
            {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
            {title && <Heading>{title}</Heading>}
          </div>
          {aside && <div className="shrink-0">{aside}</div>}
        </header>
      )}
      {children}
    </section>
  );
}
