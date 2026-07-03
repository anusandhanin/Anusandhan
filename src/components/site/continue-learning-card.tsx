import { Link } from "@tanstack/react-router";
import {
  Bot, FileText, BookOpen, Wand2, Layers, CalendarRange, ChevronRight, PlayCircle,
} from "lucide-react";
import { useContinueLearning, type ContinueItem } from "@/lib/continue-learning";

const ICONS: Record<ContinueItem["icon"], any> = {
  chat: Bot,
  note: FileText,
  pdf: BookOpen,
  quiz: Wand2,
  flashcards: Layers,
  planner: CalendarRange,
};

const TINT: Record<ContinueItem["icon"], string> = {
  chat: "from-blue-500 to-indigo-500",
  note: "from-cyan-500 to-blue-500",
  pdf: "from-orange-500 to-red-500",
  quiz: "from-violet-500 to-fuchsia-500",
  flashcards: "from-pink-500 to-rose-500",
  planner: "from-emerald-500 to-teal-500",
};

function relTime(iso: string | null): string {
  if (!iso) return "";
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.round(diff / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return `${d}d ago`;
}

export function ContinueLearningCard() {
  const { data: items = [], isLoading } = useContinueLearning();

  if (!isLoading && items.length === 0) return null;

  return (
    <section
      aria-labelledby="continue-heading"
      className="bg-card border border-border rounded-3xl p-4 sm:p-5"
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="size-8 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-500 text-white grid place-items-center">
            <PlayCircle className="size-4" aria-hidden />
          </div>
          <div>
            <h2 id="continue-heading" className="text-sm font-heading font-bold">
              Continue learning
            </h2>
            <p className="text-xs text-muted-foreground">Pick up right where you left off</p>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-16 rounded-2xl bg-muted/60 animate-pulse" />
          ))}
        </div>
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2" role="list">
          {items.slice(0, 6).map((it) => {
            const Icon = ICONS[it.icon];
            return (
              <li key={it.id}>
                <Link
                  to={it.to}
                  className="group flex items-center gap-3 p-3 rounded-2xl border border-border bg-background hover:bg-muted/50 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ring min-h-11"
                  aria-label={`Resume ${it.kind}: ${it.title}`}
                >
                  <div
                    className={`size-10 shrink-0 rounded-xl bg-gradient-to-br ${TINT[it.icon]} text-white grid place-items-center shadow-sm`}
                    aria-hidden
                  >
                    <Icon className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      {it.kind}
                    </div>
                    <div className="text-sm font-semibold truncate">{it.title}</div>
                    <div className="text-xs text-muted-foreground truncate">
                      {it.subtitle} · {relTime(it.updatedAt)}
                    </div>
                  </div>
                  <ChevronRight
                    className="size-4 text-muted-foreground group-hover:text-foreground transition"
                    aria-hidden
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
