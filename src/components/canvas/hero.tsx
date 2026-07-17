/**
 * PageHero — every authenticated page opens with this shape:
 * generous top space · optional eyebrow · display title · one supporting
 * line · one primary action. No decoration. No secondary buttons.
 */
import type { ReactNode } from "react";
import { Eyebrow } from "./eyebrow";
import { Display, Body } from "./type";

export function PageHero({
  eyebrow,
  title,
  description,
  primary,
  meta,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  primary?: ReactNode;
  meta?: ReactNode;
}) {
  return (
    <header className="pt-6 sm:pt-12 pb-4">
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <Display className={eyebrow ? "mt-3" : ""}>{title}</Display>
      {description && <Body className="mt-3 max-w-2xl">{description}</Body>}
      {meta && <div className="mt-6">{meta}</div>}
      {primary && <div className="mt-6">{primary}</div>}
    </header>
  );
}
