/**
 * PrimaryButton / GhostButton — the ONLY button styles on authenticated
 * canvas pages. Match the Home page CTAs (mk-btn-primary / mk-btn-ghost)
 * exactly. One primary per screen — this is enforced by convention.
 *
 * Renders as either <a>, <Link>, or <button> based on props.
 */
import { Link, type LinkComponentProps } from "@tanstack/react-router";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type CommonProps = {
  children: ReactNode;
  className?: string;
};

type LinkProps = CommonProps & {
  to: LinkComponentProps["to"];
  search?: LinkComponentProps["search"];
  onClick?: never;
  type?: never;
  disabled?: never;
};
type ButtonProps = CommonProps & ButtonHTMLAttributes<HTMLButtonElement> & {
  to?: never;
  search?: never;
};

function isLink(p: LinkProps | ButtonProps): p is LinkProps {
  return typeof (p as LinkProps).to !== "undefined";
}

const PRIMARY =
  "mk-btn-primary mk-press focus-ring-fx";
const GHOST =
  "mk-btn-ghost mk-press focus-ring-fx";

export function PrimaryButton(props: LinkProps | ButtonProps) {
  const cls = `${PRIMARY} ${props.className ?? ""}`.trim();
  if (isLink(props)) {
    const { to, search, children } = props;
    return (
      <Link to={to as any} search={search as any} className={cls}>
        {children}
      </Link>
    );
  }
  const { children, className: _c, ...rest } = props;
  return (
    <button className={cls} {...rest}>
      {children}
    </button>
  );
}

export function GhostButton(props: LinkProps | ButtonProps) {
  const cls = `${GHOST} ${props.className ?? ""}`.trim();
  if (isLink(props)) {
    const { to, search, children } = props;
    return (
      <Link to={to as any} search={search as any} className={cls}>
        {children}
      </Link>
    );
  }
  const { children, className: _c, ...rest } = props;
  return (
    <button className={cls} {...rest}>
      {children}
    </button>
  );
}
