import { Link, useRouterState } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

export type Tab = { to: string; label: string; comingSoon?: boolean };

export function TabNav({ tabs, base }: { tabs: Tab[]; base: string }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav
      aria-label="Section tabs"
      className="sticky top-14 z-20 -mx-6 mb-6 flex gap-1 overflow-x-auto border-b border-border/60 bg-background/95 px-6 backdrop-blur"
    >
      {tabs.map((t) => {
        const href = `${base}${t.to}`;
        const active =
          pathname === href ||
          (t.to !== "" && pathname.startsWith(href + "/")) ||
          (t.to === "" && pathname === base);
        return (
          <Link
            key={t.label}
            to={href}
            className={cn(
              "relative shrink-0 px-3 py-2.5 text-sm transition-colors",
              active
                ? "font-medium text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <span className="inline-flex items-center gap-1.5">
              {t.label}
              {t.comingSoon && (
                <span className="rounded border border-border/60 bg-muted px-1 py-px text-[9px] font-medium uppercase tracking-wider text-muted-foreground">
                  Soon
                </span>
              )}
            </span>
            {active && (
              <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-foreground" />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
