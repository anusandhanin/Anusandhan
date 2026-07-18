import { Link, useLocation } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth";
import {
  getWorkspaceForPath,
  isNavItemActive,
  type WorkspaceConfig,
} from "@/lib/navigation/workspace-nav";

/**
 * WorkspaceSidebar — the single secondary rail rendered inside every
 * primary workspace. Same spacing, typography, active state and
 * collapse behaviour everywhere. Content comes from `workspace-nav.ts`.
 */
export function WorkspaceSidebar({
  workspace,
  className,
}: {
  workspace?: WorkspaceConfig;
  className?: string;
}) {
  const { pathname } = useLocation();
  const { isAdmin } = useAuth();
  const ws = workspace ?? getWorkspaceForPath(pathname);

  return (
    <aside
      className={cn(
        "hidden xl:flex flex-col shrink-0 w-[240px] h-[calc(100dvh-4.5rem)]",
        "sticky top-[64px] my-2 mr-2 rounded-2xl border border-border/70",
        "bg-card/60 backdrop-blur-xl shadow-sm",
        className,
      )}
      aria-label={`${ws.label} navigation`}
    >
      <div className="px-4 pt-4 pb-2">
        <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          Workspace
        </div>
        <div className="mt-0.5 font-heading text-base font-bold">{ws.label}</div>
      </div>

      <nav className="flex-1 overflow-y-auto scrollbar-hide px-2 pb-3">
        {ws.groups.map((group) => {
          const items = group.items.filter((it) => !it.role || (it.role === "admin" && isAdmin));
          if (items.length === 0) return null;
          return (
            <div key={group.label} className="mt-3 first:mt-1">
              <div className="px-3 mb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80">
                {group.label}
              </div>
              <div className="flex flex-col gap-0.5">
                {items.map((item) => {
                  const active = isNavItemActive(pathname, item);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group relative flex items-center gap-2.5 h-9 px-3 rounded-lg text-[13px] font-medium transition",
                        "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        active
                          ? "bg-brand-soft text-brand"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      <item.icon className={cn("size-4 shrink-0", active && "text-brand")} />
                      <span className="flex-1 truncate">{item.label}</span>
                      {item.badge && (
                        <span
                          className={cn(
                            "text-[9px] px-1.5 py-0.5 rounded-full font-bold",
                            active ? "bg-brand-foreground/20" : "bg-brand-soft text-brand",
                          )}
                        >
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>
    </aside>
  );
}

/**
 * WorkspaceChipRail — horizontal, scrollable version of the workspace
 * sidebar for tablet / mobile. Renders a flat list of every item in
 * the current workspace so nothing goes missing on small screens.
 */
export function WorkspaceChipRail({ className }: { className?: string }) {
  const { pathname } = useLocation();
  const { isAdmin } = useAuth();
  const ws = getWorkspaceForPath(pathname);
  const items = ws.groups.flatMap((g) =>
    g.items.filter((it) => !it.role || (it.role === "admin" && isAdmin)),
  );

  return (
    <div
      className={cn(
        "xl:hidden lg:hidden overflow-x-auto scrollbar-hide",
        "border-b border-border/60 bg-background/80 backdrop-blur-xl",
        className,
      )}
      aria-label={`${ws.label} sections`}
    >
      <div className="flex items-center gap-1.5 px-3 py-2 min-w-max">
        {items.map((item) => {
          const active = isNavItemActive(pathname, item);
          return (
            <Link
              key={item.to}
              to={item.to}
              aria-current={active ? "page" : undefined}
              className={cn(
                "shrink-0 inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-semibold transition",
                active
                  ? "bg-brand text-brand-foreground shadow-sm"
                  : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <item.icon className="size-3.5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
