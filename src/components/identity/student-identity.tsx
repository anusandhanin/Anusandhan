import { Link } from "@tanstack/react-router";
import { BadgeCheck, Flame, Zap, GraduationCap } from "lucide-react";
import { useStudentIdentity, type IdentityTheme } from "@/lib/student-identity";

type Variant = "compact" | "mini" | "inline" | "sidebar";

/**
 * Shared identity chip used across the platform. Reuses the same cached
 * queries as the Profile page — no extra fetches when mounted anywhere.
 */
export function StudentIdentity({
  variant = "compact",
  showXp = true,
  showStreak = true,
  className = "",
  contextLine,
}: {
  variant?: Variant;
  showXp?: boolean;
  showStreak?: boolean;
  className?: string;
  /** small, contextual second line — e.g. "Readiness 62%" on exam hub */
  contextLine?: React.ReactNode;
}) {
  const id = useStudentIdentity();
  if (!id.ready) return null;

  const themeRing = themeRingClass(id.theme);
  const Avatar = (
    <div className={`relative shrink-0 rounded-full p-[2px] bg-gradient-to-br ${themeRing}`}>
      <div className="rounded-full bg-background p-[2px]">
        {id.avatarUrl ? (
          <img src={id.avatarUrl} alt="" className={avatarSize(variant)} loading="lazy" />
        ) : (
          <div className={`${avatarSize(variant)} grid place-items-center bg-muted text-foreground/80 font-semibold`}>
            {id.initial}
          </div>
        )}
      </div>
      {id.verified && (
        <span className="absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full bg-background grid place-items-center">
          <BadgeCheck className="size-3 text-primary" />
        </span>
      )}
    </div>
  );

  if (variant === "mini") {
    return (
      <Link to="/profile" aria-label="Open profile" className={`inline-flex items-center gap-2 ${className}`}>
        {Avatar}
      </Link>
    );
  }

  if (variant === "inline") {
    return (
      <Link to="/profile" className={`inline-flex items-center gap-2 rounded-full border border-border/60 bg-card/70 backdrop-blur px-2 py-1 text-xs hover:bg-card transition ${className}`}>
        {Avatar}
        <span className="font-medium truncate max-w-[10rem]">{id.fullName}</span>
        <span className="text-muted-foreground">L{id.level}</span>
      </Link>
    );
  }

  if (variant === "sidebar") {
    return (
      <Link to="/profile" className={`group flex items-center gap-3 rounded-2xl border border-border/60 bg-card/70 backdrop-blur p-3 hover:bg-card transition ${className}`}>
        {Avatar}
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold truncate">{id.fullName}</div>
          <div className="text-[11px] text-muted-foreground truncate">{id.studentId}</div>
          <ProgressBar pct={id.levelPct} theme={id.theme} />
          <div className="mt-1 flex items-center gap-3 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1"><GraduationCap className="size-3" />L{id.level}</span>
            {showStreak && <span className="inline-flex items-center gap-1"><Flame className="size-3 text-orange-500" />{id.streak}</span>}
            {showXp && <span className="inline-flex items-center gap-1"><Zap className="size-3 text-amber-500" />{formatCompact(id.totalXp)}</span>}
          </div>
        </div>
      </Link>
    );
  }

  // compact (default)
  return (
    <Link
      to="/profile"
      className={`group flex items-center gap-3 rounded-2xl border border-border/60 bg-card/70 backdrop-blur px-3 py-2 hover:bg-card transition ${className}`}
    >
      {Avatar}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold truncate">{id.fullName}</span>
          <span className="hidden sm:inline text-[10px] uppercase tracking-wider text-muted-foreground">{id.rank}</span>
        </div>
        <div className="text-[11px] text-muted-foreground truncate">
          {id.studentId} · {id.track}
        </div>
        {contextLine && <div className="text-[11px] text-foreground/80 truncate mt-0.5">{contextLine}</div>}
      </div>
      <div className="hidden sm:flex flex-col items-end gap-1 shrink-0">
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1"><GraduationCap className="size-3" />L{id.level}</span>
          {showStreak && <span className="inline-flex items-center gap-1"><Flame className="size-3 text-orange-500" />{id.streak}</span>}
          {showXp && <span className="inline-flex items-center gap-1"><Zap className="size-3 text-amber-500" />{formatCompact(id.totalXp)}</span>}
        </div>
        <div className="w-24"><ProgressBar pct={id.levelPct} theme={id.theme} /></div>
      </div>
    </Link>
  );
}

function ProgressBar({ pct, theme }: { pct: number; theme: IdentityTheme }) {
  return (
    <div className="h-1 rounded-full bg-muted overflow-hidden">
      <div
        className={`h-full bg-gradient-to-r ${themeRingClass(theme)} transition-[width] duration-700 ease-out`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

function themeRingClass(t: IdentityTheme): string {
  switch (t) {
    case "gold": return "from-amber-400 via-yellow-500 to-amber-600";
    case "scholar": return "from-sky-400 via-indigo-500 to-violet-600";
    case "explorer": return "from-emerald-400 via-teal-500 to-cyan-600";
    case "researcher": return "from-violet-400 via-purple-500 to-fuchsia-600";
    case "olympiad": return "from-rose-400 via-pink-500 to-orange-500";
    case "civil-services": return "from-amber-500 via-orange-500 to-rose-600";
    case "engineer": return "from-slate-400 via-blue-500 to-indigo-600";
    case "doctor": return "from-red-400 via-rose-500 to-pink-600";
    case "campus-green": return "from-lime-400 via-emerald-500 to-teal-600";
    case "midnight": return "from-indigo-500 via-purple-700 to-slate-900";
  }
}

function avatarSize(v: Variant) {
  if (v === "mini") return "size-8 rounded-full object-cover";
  if (v === "inline") return "size-6 rounded-full object-cover";
  if (v === "sidebar") return "size-12 rounded-full object-cover";
  return "size-11 rounded-full object-cover";
}

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}
