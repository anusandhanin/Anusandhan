import { Link } from "@tanstack/react-router";

export type ContinueItem = {
  key: string;
  icon: string;
  label: string;
  sub?: string;
  to?: string;
  onClick?: () => void;
  tint?: string;
};

const DEFAULT_TINTS = [
  "from-blue-500/15 to-indigo-500/5",
  "from-violet-500/15 to-fuchsia-500/5",
  "from-pink-500/15 to-rose-500/5",
  "from-emerald-500/15 to-teal-500/5",
  "from-amber-500/15 to-orange-500/5",
  "from-sky-500/15 to-cyan-500/5",
];

export function ContinueLearningStrip({
  items,
  emptyHint,
}: {
  items: ContinueItem[];
  emptyHint?: string;
}) {
  if (!items.length) {
    if (!emptyHint) return null;
    return (
      <div className="rounded-2xl border border-dashed border-border/70 bg-gradient-to-br from-blue-500/5 to-violet-500/5 px-4 py-3 text-xs text-muted-foreground">
        ✨ {emptyHint}
      </div>
    );
  }
  return (
    <div>
      <div className="flex items-center gap-1.5 mb-2 px-0.5">
        <span className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">
          📖 Continue learning
        </span>
      </div>
      <div className="-mx-1 overflow-x-auto scrollbar-none">
        <div className="flex gap-2.5 px-1 pb-2 min-w-min">
          {items.map((it, i) => {
            const tint = it.tint ?? DEFAULT_TINTS[i % DEFAULT_TINTS.length];
            const inner = (
              <div
                className={`shrink-0 w-[200px] rounded-2xl border border-border/60 bg-gradient-to-br ${tint} backdrop-blur-md p-3 shadow-sm hover:shadow-md hover:-translate-y-0.5 active:scale-[0.98] transition-all`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-lg leading-none">{it.icon}</span>
                  <div className="text-[13px] font-semibold truncate">{it.label}</div>
                </div>
                {it.sub && (
                  <div className="mt-1 text-[11px] text-muted-foreground line-clamp-2">
                    {it.sub}
                  </div>
                )}
              </div>
            );
            return it.to ? (
              <Link key={it.key} to={it.to} className="shrink-0">
                {inner}
              </Link>
            ) : (
              <button
                key={it.key}
                type="button"
                onClick={it.onClick}
                className="shrink-0 text-left"
              >
                {inner}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
