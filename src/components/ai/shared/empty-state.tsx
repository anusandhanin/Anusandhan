import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";

export function EmptyState({
  icon,
  title,
  subtitle,
  action,
  children,
}: {
  icon: string;
  title: string;
  subtitle?: string;
  action?: { label: string; to?: string; onClick?: () => void };
  children?: ReactNode;
}) {
  const btnCls =
    "inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white text-sm font-semibold shadow-md hover:shadow-lg hover:-translate-y-0.5 transition";
  return (
    <div className="relative overflow-hidden rounded-3xl border border-dashed border-border/70 bg-gradient-to-br from-indigo-500/5 via-violet-500/5 to-fuchsia-500/5 p-6 sm:p-10 text-center">
      <div className="mx-auto size-14 sm:size-16 rounded-2xl grid place-items-center text-3xl bg-white/70 dark:bg-white/5 border border-white/60 dark:border-white/10 shadow-sm mb-3 animate-in fade-in zoom-in-95">
        {icon}
      </div>
      <h3 className="font-heading text-lg sm:text-xl font-bold">{title}</h3>
      {subtitle && (
        <p className="mt-1 text-sm text-muted-foreground max-w-md mx-auto">{subtitle}</p>
      )}
      {action &&
        (action.to ? (
          <Link to={action.to} className={btnCls + " mt-4"}>
            ✨ {action.label}
          </Link>
        ) : (
          <button type="button" onClick={action.onClick} className={btnCls + " mt-4"}>
            ✨ {action.label}
          </button>
        ))}
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}
