/* ─────────────────────────────────────────────────────────────
   Anusandhan Card Design System — foundation primitives.

   All cards compose on the shared WorkspaceCard surface so they
   inherit hover elevation, focus ring, dark-mode tokens, skeleton
   and empty-state behavior. Import from "@/components/cards".
   ───────────────────────────────────────────────────────────── */

import { memo, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight, Bookmark, Clock, Sparkles, Zap, ExternalLink,
  ChevronRight, Play, Trophy, AlertCircle, CalendarDays,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  WorkspaceCard,
  WorkspaceCardGrid,
  KpiCard,
  ProgressRing,
  SmartEmpty,
  useAnimatedCount,
} from "@/components/workspace/card";

/* Re-export the shared primitives so consumers have one import. */
export {
  WorkspaceCard as Card,
  WorkspaceCardGrid as CardGrid,
  KpiCard as MetricCard,
  ProgressRing,
  SmartEmpty as EmptyStateCard,
  useAnimatedCount,
};

/* ─────────────── Tokens ─────────────── */

export type Tone =
  | "brand" | "flame" | "green" | "violet" | "rose" | "sky" | "amber";

const TONE_SOFT: Record<Tone, string> = {
  brand: "text-brand bg-brand-soft",
  flame: "text-amber-700 dark:text-amber-200 bg-amber-100/70 dark:bg-amber-900/30",
  amber: "text-amber-700 dark:text-amber-200 bg-amber-100/70 dark:bg-amber-900/30",
  green: "text-emerald-700 dark:text-emerald-200 bg-emerald-100/70 dark:bg-emerald-900/30",
  violet: "text-violet-700 dark:text-violet-200 bg-violet-100/70 dark:bg-violet-900/30",
  rose:  "text-rose-700  dark:text-rose-200  bg-rose-100/70  dark:bg-rose-900/30",
  sky:   "text-sky-700   dark:text-sky-200   bg-sky-100/70   dark:bg-sky-900/30",
};

const TONE_STRIPE: Record<Tone, string> = {
  brand: "bg-brand",
  flame: "bg-amber-500",
  amber: "bg-amber-500",
  green: "bg-emerald-500",
  violet: "bg-violet-500",
  rose:  "bg-rose-500",
  sky:   "bg-sky-500",
};

const TONE_GRAD: Record<Tone, string> = {
  brand: "from-brand/12 via-brand/6 to-transparent",
  flame: "from-amber-500/15 via-amber-500/6 to-transparent",
  amber: "from-amber-500/15 via-amber-500/6 to-transparent",
  green: "from-emerald-500/15 via-emerald-500/6 to-transparent",
  violet: "from-violet-500/15 via-violet-500/6 to-transparent",
  rose:  "from-rose-500/15 via-rose-500/6 to-transparent",
  sky:   "from-sky-500/15 via-sky-500/6 to-transparent",
};

/* ─────────────── Shared building blocks ─────────────── */

export function CategoryChip({
  tone = "brand", icon: Icon, children, className,
}: { tone?: Tone; icon?: LucideIcon; children: ReactNode; className?: string }) {
  return (
    <span className={cn(
      "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest",
      TONE_SOFT[tone], className,
    )}>
      {Icon ? <Icon className="size-3" aria-hidden /> : null}
      {children}
    </span>
  );
}

export function PriorityStripe({ tone = "brand" }: { tone?: Tone }) {
  return (
    <span
      aria-hidden
      className={cn("absolute inset-y-0 left-0 w-1 rounded-l-[inherit]", TONE_STRIPE[tone])}
    />
  );
}

/* ─────────────── HeroCard ───────────────
   Large, high-emphasis card for Today's Mission, Exam Readiness,
   Daily Goal, Exam Countdown, AI Recommendation.
   ─────────────────────────────────────── */

export type HeroCardProps = {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  tone?: Tone;
  icon?: LucideIcon;
  progress?: number;                  // 0–100
  progressLabel?: string;
  primaryCta?: { label: string; to?: string; onClick?: () => void };
  secondaryCta?: { label: string; to?: string; onClick?: () => void };
  media?: ReactNode;                  // illustration/right column
  children?: ReactNode;               // rendered below CTAs
  className?: string;
};

export const HeroCard = memo(function HeroCard({
  eyebrow, title, description, tone = "brand", icon: Icon,
  progress, progressLabel, primaryCta, secondaryCta, media, children, className,
}: HeroCardProps) {
  return (
    <section className={cn(
      "group relative overflow-hidden card-surface card-hover focus-ring",
      "bg-gradient-to-br", TONE_GRAD[tone],
      className,
    )}>
      <div className="grid gap-5 p-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-6 md:p-6">
        <div className="min-w-0">
          {eyebrow ? (
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              {Icon ? <Icon className="size-3.5" aria-hidden /> : null}
              <span className="truncate">{eyebrow}</span>
            </div>
          ) : null}
          <h2 className="mt-1 font-heading text-2xl font-black leading-tight text-foreground md:text-3xl">
            {title}
          </h2>
          {description ? (
            <p className="mt-2 max-w-prose text-sm text-muted-foreground">{description}</p>
          ) : null}

          {typeof progress === "number" ? (
            <div className="mt-4">
              <div className="mb-1 flex items-baseline justify-between text-[11px] font-semibold text-muted-foreground">
                <span>{progressLabel ?? "Progress"}</span>
                <span className="tabular-nums text-foreground">{Math.round(progress)}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={cn("h-full rounded-full transition-[width] duration-700 ease-out", TONE_STRIPE[tone])}
                  style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
                />
              </div>
            </div>
          ) : null}

          {(primaryCta || secondaryCta) ? (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {primaryCta ? (
                <CtaButton {...primaryCta} variant="primary" />
              ) : null}
              {secondaryCta ? (
                <CtaButton {...secondaryCta} variant="ghost" />
              ) : null}
            </div>
          ) : null}

          {children ? <div className="mt-4">{children}</div> : null}
        </div>

        {media ? (
          <div className="shrink-0 self-center justify-self-end">{media}</div>
        ) : null}
      </div>
    </section>
  );
});

function CtaButton({
  label, to, onClick, variant,
}: { label: string; to?: string; onClick?: () => void; variant: "primary" | "ghost" }) {
  const cls = variant === "primary"
    ? "gap-1.5"
    : "gap-1.5 text-muted-foreground";
  if (to) {
    return (
      <Button asChild size="sm" variant={variant === "primary" ? "default" : "ghost"} className={cls}>
        <Link to={to}>{label} <ArrowRight className="size-3.5" aria-hidden /></Link>
      </Button>
    );
  }
  return (
    <Button size="sm" variant={variant === "primary" ? "default" : "ghost"} className={cls} onClick={onClick}>
      {label} <ArrowRight className="size-3.5" aria-hidden />
    </Button>
  );
}

/* ─────────────── AIInsightCard ─────────────── */

export type AIInsightCardProps = {
  title: string;
  reason?: string;
  confidence?: number;    // 0–100
  improvement?: string;
  cta?: { label: string; to?: string; onClick?: () => void };
  onExplain?: () => void;
  className?: string;
};

export const AIInsightCard = memo(function AIInsightCard({
  title, reason, confidence, improvement, cta, onExplain, className,
}: AIInsightCardProps) {
  return (
    <section className={cn(
      "group relative overflow-hidden card-surface card-hover focus-ring",
      "bg-gradient-to-br", TONE_GRAD.violet,
      className,
    )}>
      <div className="p-4">
        <div className="flex items-center gap-2">
          <div className={cn("grid size-7 place-items-center rounded-lg", TONE_SOFT.violet)}>
            <Sparkles className="size-3.5" aria-hidden />
          </div>
          <CategoryChip tone="violet">AI Insight</CategoryChip>
          {typeof confidence === "number" ? (
            <span className="ml-auto text-[10px] font-semibold text-muted-foreground tabular-nums">
              {Math.round(confidence)}% confident
            </span>
          ) : null}
        </div>
        <h3 className="mt-2 text-sm font-bold text-foreground">{title}</h3>
        {reason ? (
          <p className="mt-1 text-[12px] text-muted-foreground">{reason}</p>
        ) : null}
        {improvement ? (
          <div className="mt-2 inline-flex items-center gap-1 rounded-md bg-emerald-100/70 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-200">
            <Zap className="size-3" aria-hidden /> {improvement}
          </div>
        ) : null}
        {(cta || onExplain) ? (
          <div className="mt-3 flex items-center gap-2">
            {cta ? <CtaButton {...cta} variant="primary" /> : null}
            {onExplain ? (
              <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={onExplain}>
                Explain why
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
});

/* ─────────────── NotificationCard ─────────────── */

export type NotificationCardProps = {
  title: string;
  summary?: string;
  category?: string;
  tone?: Tone;                 // priority
  icon?: LucideIcon;
  examBadge?: string;
  countdown?: string;          // "3 days left"
  href?: string;               // official source
  read?: boolean;
  onBookmark?: () => void;
  onDismiss?: () => void;
  onMarkRead?: () => void;
  className?: string;
};

export const NotificationCard = memo(function NotificationCard({
  title, summary, category, tone = "brand", icon: Icon,
  examBadge, countdown, href, read, onBookmark, onDismiss, onMarkRead, className,
}: NotificationCardProps) {
  return (
    <article className={cn(
      "group relative overflow-hidden card-surface card-hover focus-ring",
      !read && "ring-1 ring-inset ring-border/40",
      className,
    )}>
      <PriorityStripe tone={tone} />
      <div className="p-4 pl-5">
        <div className="flex items-start gap-2">
          <div className={cn("grid size-8 shrink-0 place-items-center rounded-xl", TONE_SOFT[tone])}>
            {Icon ? <Icon className="size-4" aria-hidden /> : <AlertCircle className="size-4" aria-hidden />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {category ? <CategoryChip tone={tone}>{category}</CategoryChip> : null}
              {examBadge ? (
                <Badge variant="secondary" className="text-[10px] font-bold uppercase tracking-widest">
                  {examBadge}
                </Badge>
              ) : null}
              {countdown ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-muted-foreground">
                  <Clock className="size-3" aria-hidden /> {countdown}
                </span>
              ) : null}
              {!read ? (
                <span aria-label="Unread" className="ml-auto size-1.5 rounded-full bg-brand" />
              ) : null}
            </div>
            <h3 className="mt-1 text-[13px] font-semibold leading-snug text-foreground">{title}</h3>
            {summary ? (
              <p className="mt-1 text-[12px] text-muted-foreground">{summary}</p>
            ) : null}
            <div className="mt-2 flex flex-wrap items-center gap-1 opacity-90 transition-opacity group-hover:opacity-100">
              {href ? (
                <Button asChild size="sm" variant="ghost" className="h-7 gap-1 text-[11px]">
                  <a href={href} target="_blank" rel="noreferrer">
                    Official source <ExternalLink className="size-3" aria-hidden />
                  </a>
                </Button>
              ) : null}
              {onBookmark ? (
                <Button size="sm" variant="ghost" className="h-7 gap-1 text-[11px]" onClick={onBookmark}>
                  <Bookmark className="size-3" aria-hidden /> Save
                </Button>
              ) : null}
              {onMarkRead && !read ? (
                <Button size="sm" variant="ghost" className="h-7 text-[11px]" onClick={onMarkRead}>
                  Mark read
                </Button>
              ) : null}
              {onDismiss ? (
                <Button size="sm" variant="ghost" className="h-7 text-[11px] text-muted-foreground" onClick={onDismiss}>
                  Dismiss
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
});

/* ─────────────── TimelineCard ─────────────── */

export type TimelineCardProps = {
  step: number;
  title: string;
  duration?: string;
  xp?: number;
  difficulty?: "Easy" | "Medium" | "Hard";
  status?: "todo" | "active" | "done";
  onStart?: () => void;
  to?: string;
  className?: string;
};

export const TimelineCard = memo(function TimelineCard({
  step, title, duration, xp, difficulty, status = "todo", onStart, to, className,
}: TimelineCardProps) {
  const diffTone: Tone =
    difficulty === "Hard" ? "rose" : difficulty === "Medium" ? "amber" : "green";
  return (
    <div className={cn(
      "group relative flex items-center gap-3 card-surface card-hover focus-ring p-3",
      className,
    )}>
      <div className={cn(
        "grid size-9 shrink-0 place-items-center rounded-xl font-heading text-sm font-black tabular-nums",
        status === "done" ? TONE_SOFT.green
          : status === "active" ? TONE_SOFT.brand
          : "bg-muted text-muted-foreground",
      )}>
        {status === "done" ? "✓" : step}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          {difficulty ? <CategoryChip tone={diffTone}>{difficulty}</CategoryChip> : null}
          {duration ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-muted-foreground">
              <Clock className="size-3" aria-hidden /> {duration}
            </span>
          ) : null}
          {typeof xp === "number" ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 dark:text-amber-200">
              <Trophy className="size-3" aria-hidden /> {xp} XP
            </span>
          ) : null}
        </div>
        <div className="mt-0.5 truncate text-[13px] font-semibold text-foreground">{title}</div>
      </div>
      {status !== "done" ? (
        to ? (
          <Button asChild size="sm" variant="ghost" className="shrink-0 gap-1">
            <Link to={to}><Play className="size-3.5" aria-hidden /> Start</Link>
          </Button>
        ) : onStart ? (
          <Button size="sm" variant="ghost" className="shrink-0 gap-1" onClick={onStart}>
            <Play className="size-3.5" aria-hidden /> Start
          </Button>
        ) : null
      ) : null}
    </div>
  );
});

/* ─────────────── ResourceCard ─────────────── */

export type ResourceKind = "book" | "video" | "pyq" | "pdf" | "notes" | "flashcards" | "mindmap";

export type ResourceCardProps = {
  kind: ResourceKind;
  title: string;
  subtitle?: string;
  readingTime?: string;
  difficulty?: "Easy" | "Medium" | "Hard";
  bookmarked?: boolean;
  onBookmark?: () => void;
  to?: string;
  className?: string;
};

const KIND_LABEL: Record<ResourceKind, string> = {
  book: "Book", video: "Video", pyq: "PYQ", pdf: "PDF",
  notes: "Notes", flashcards: "Flashcards", mindmap: "Mindmap",
};

export const ResourceCard = memo(function ResourceCard({
  kind, title, subtitle, readingTime, difficulty, bookmarked,
  onBookmark, to, className,
}: ResourceCardProps) {
  const body = (
    <div className={cn(
      "group relative flex h-full flex-col card-surface card-hover focus-ring p-3.5",
      className,
    )}>
      <div className="flex items-start justify-between gap-2">
        <CategoryChip tone="sky">{KIND_LABEL[kind]}</CategoryChip>
        {onBookmark ? (
          <button
            type="button"
            onClick={(e) => { e.preventDefault(); onBookmark(); }}
            aria-pressed={bookmarked}
            aria-label={bookmarked ? "Remove bookmark" : "Bookmark"}
            className="rounded-md p-1 text-muted-foreground hover:bg-muted"
          >
            <Bookmark className={cn("size-3.5", bookmarked && "fill-current text-brand")} aria-hidden />
          </button>
        ) : null}
      </div>
      <h3 className="mt-2 text-[13px] font-semibold leading-snug text-foreground line-clamp-2">{title}</h3>
      {subtitle ? (
        <p className="mt-0.5 text-[11px] text-muted-foreground line-clamp-2">{subtitle}</p>
      ) : null}
      <div className="mt-auto flex items-center gap-2 pt-2 text-[10px] font-semibold text-muted-foreground">
        {readingTime ? (
          <span className="inline-flex items-center gap-1"><Clock className="size-3" aria-hidden /> {readingTime}</span>
        ) : null}
        {difficulty ? (
          <span className="inline-flex items-center gap-1"><Zap className="size-3" aria-hidden /> {difficulty}</span>
        ) : null}
      </div>
    </div>
  );
  return to ? <Link to={to} className="block h-full">{body}</Link> : body;
});

/* ─────────────── ContinueLearningCard ─────────────── */

export type ContinueLearningCardProps = {
  subject: string;
  chapter: string;
  progress: number;      // 0–100
  timeLeft?: string;
  nextMilestone?: string;
  to?: string;
  className?: string;
};

export const ContinueLearningCard = memo(function ContinueLearningCard({
  subject, chapter, progress, timeLeft, nextMilestone, to, className,
}: ContinueLearningCardProps) {
  return (
    <section className={cn(
      "group relative overflow-hidden card-surface card-hover focus-ring",
      "bg-gradient-to-br", TONE_GRAD.brand,
      className,
    )}>
      <div className="flex items-center gap-4 p-4">
        <ProgressRing value={progress} size={64} stroke={7} sublabel="Done" />
        <div className="min-w-0 flex-1">
          <CategoryChip tone="brand">{subject}</CategoryChip>
          <h3 className="mt-1 truncate text-[13px] font-semibold text-foreground">{chapter}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
            {timeLeft ? <span className="inline-flex items-center gap-1"><Clock className="size-3" aria-hidden /> {timeLeft}</span> : null}
            {nextMilestone ? <span>· {nextMilestone}</span> : null}
          </div>
        </div>
        {to ? (
          <Button asChild size="sm" className="shrink-0 gap-1">
            <Link to={to}>Resume <ChevronRight className="size-3.5" aria-hidden /></Link>
          </Button>
        ) : null}
      </div>
    </section>
  );
});

/* ─────────────── SubjectCard / ChapterCard ─────────────── */

export type SubjectCardProps = {
  name: string;
  cover?: ReactNode;
  completion: number;
  difficulty?: "Easy" | "Medium" | "Hard";
  weakTopics?: number;
  to?: string;
  className?: string;
};

export const SubjectCard = memo(function SubjectCard({
  name, cover, completion, difficulty, weakTopics, to, className,
}: SubjectCardProps) {
  const body = (
    <div className={cn(
      "group relative overflow-hidden card-surface card-hover focus-ring p-4",
      className,
    )}>
      <div className="flex items-center gap-3">
        <div className={cn(
          "grid size-12 shrink-0 place-items-center overflow-hidden rounded-2xl",
          TONE_SOFT.brand,
        )}>
          {cover ?? <span className="font-heading text-lg font-black">{name.slice(0, 1)}</span>}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[13px] font-semibold text-foreground">{name}</h3>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
            {difficulty ? <CategoryChip tone={difficulty === "Hard" ? "rose" : difficulty === "Medium" ? "amber" : "green"}>{difficulty}</CategoryChip> : null}
            {typeof weakTopics === "number" && weakTopics > 0 ? (
              <span className="text-[10px] font-semibold text-rose-600 dark:text-rose-300">
                {weakTopics} weak
              </span>
            ) : null}
          </div>
        </div>
        <ProgressRing value={completion} size={44} stroke={5} />
      </div>
    </div>
  );
  return to ? <Link to={to} className="block">{body}</Link> : body;
});

export type ChapterCardProps = {
  title: string;
  completion: number;
  confidence?: number;
  solved?: number;
  dueRevision?: boolean;
  to?: string;
  className?: string;
};

export const ChapterCard = memo(function ChapterCard({
  title, completion, confidence, solved, dueRevision, to, className,
}: ChapterCardProps) {
  const body = (
    <div className={cn(
      "group relative card-surface card-hover focus-ring p-3.5",
      className,
    )}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[13px] font-semibold text-foreground">{title}</h3>
          <div className="mt-1 grid grid-cols-3 gap-2 text-[10px] font-semibold text-muted-foreground">
            <Stat label="Done" value={`${Math.round(completion)}%`} />
            {typeof confidence === "number" ? <Stat label="Conf" value={`${Math.round(confidence)}%`} /> : null}
            {typeof solved === "number" ? <Stat label="Solved" value={solved.toString()} /> : null}
          </div>
        </div>
        {dueRevision ? (
          <CategoryChip tone="amber">Revise</CategoryChip>
        ) : null}
      </div>
      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full transition-[width] duration-700 ease-out", TONE_STRIPE.brand)}
          style={{ width: `${Math.max(0, Math.min(100, completion))}%` }}
        />
      </div>
    </div>
  );
  return to ? <Link to={to} className="block">{body}</Link> : body;
});

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <div className="tabular-nums text-foreground">{value}</div>
      <div className="uppercase tracking-widest text-[9px]">{label}</div>
    </div>
  );
}

/* ─────────────── CurrentAffairsCard ─────────────── */

export type CurrentAffairsCardProps = {
  headline: string;
  category?: string;
  date?: string;
  importance?: "Low" | "Medium" | "High";
  examRelevance?: string[];
  summary?: string;
  onSave?: () => void;
  onQuizMe?: () => void;
  className?: string;
};

export const CurrentAffairsCard = memo(function CurrentAffairsCard({
  headline, category, date, importance, examRelevance, summary,
  onSave, onQuizMe, className,
}: CurrentAffairsCardProps) {
  const impTone: Tone = importance === "High" ? "rose" : importance === "Medium" ? "amber" : "sky";
  return (
    <article className={cn(
      "group relative overflow-hidden card-surface card-hover focus-ring p-4",
      className,
    )}>
      <div className="flex flex-wrap items-center gap-1.5">
        {category ? <CategoryChip tone="sky">{category}</CategoryChip> : null}
        {importance ? <CategoryChip tone={impTone}>{importance}</CategoryChip> : null}
        {date ? <span className="ml-auto text-[10px] font-semibold text-muted-foreground">{date}</span> : null}
      </div>
      <h3 className="mt-2 font-heading text-[15px] font-bold leading-snug text-foreground">
        {headline}
      </h3>
      {summary ? (
        <p className="mt-1 text-[12px] text-muted-foreground line-clamp-3">{summary}</p>
      ) : null}
      {examRelevance?.length ? (
        <div className="mt-2 flex flex-wrap gap-1">
          {examRelevance.map((e) => (
            <Badge key={e} variant="secondary" className="text-[10px]">{e}</Badge>
          ))}
        </div>
      ) : null}
      {(onSave || onQuizMe) ? (
        <div className="mt-3 flex items-center gap-1">
          {onSave ? (
            <Button size="sm" variant="ghost" className="h-7 gap-1 text-[11px]" onClick={onSave}>
              <Bookmark className="size-3" aria-hidden /> Save
            </Button>
          ) : null}
          {onQuizMe ? (
            <Button size="sm" variant="ghost" className="h-7 gap-1 text-[11px]" onClick={onQuizMe}>
              <Sparkles className="size-3" aria-hidden /> Quiz me
            </Button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
});

/* ─────────────── ExamCard ─────────────── */

export type ExamCardProps = {
  name: string;
  logo?: ReactNode;
  status?: "open" | "closing" | "upcoming" | "results";
  daysRemaining?: number;
  readiness?: number;
  syllabusProgress?: number;
  latestUpdate?: string;
  to?: string;
  className?: string;
};

const EXAM_STATUS: Record<NonNullable<ExamCardProps["status"]>, { tone: Tone; label: string }> = {
  open:    { tone: "green",  label: "Applications open" },
  closing: { tone: "rose",   label: "Closing soon" },
  upcoming:{ tone: "sky",    label: "Upcoming" },
  results: { tone: "violet", label: "Results" },
};

export const ExamCard = memo(function ExamCard({
  name, logo, status, daysRemaining, readiness, syllabusProgress,
  latestUpdate, to, className,
}: ExamCardProps) {
  const meta = status ? EXAM_STATUS[status] : null;
  const body = (
    <div className={cn(
      "group relative overflow-hidden card-surface card-hover focus-ring p-4",
      className,
    )}>
      <div className="flex items-start gap-3">
        <div className={cn(
          "grid size-12 shrink-0 place-items-center overflow-hidden rounded-2xl",
          TONE_SOFT.brand,
        )}>
          {logo ?? <span className="font-heading text-base font-black">{name.slice(0, 2).toUpperCase()}</span>}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-heading text-sm font-bold text-foreground">{name}</h3>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
            {meta ? <CategoryChip tone={meta.tone}>{meta.label}</CategoryChip> : null}
            {typeof daysRemaining === "number" ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-muted-foreground">
                <CalendarDays className="size-3" aria-hidden /> {daysRemaining}d left
              </span>
            ) : null}
          </div>
        </div>
        {typeof readiness === "number" ? (
          <ProgressRing value={readiness} size={44} stroke={5} sublabel="Ready" />
        ) : null}
      </div>
      {typeof syllabusProgress === "number" ? (
        <div className="mt-3">
          <div className="mb-1 flex items-baseline justify-between text-[10px] font-semibold text-muted-foreground">
            <span>Syllabus</span><span className="tabular-nums text-foreground">{Math.round(syllabusProgress)}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={cn("h-full rounded-full transition-[width] duration-700 ease-out", TONE_STRIPE.brand)}
              style={{ width: `${Math.max(0, Math.min(100, syllabusProgress))}%` }}
            />
          </div>
        </div>
      ) : null}
      {latestUpdate ? (
        <p className="mt-2 line-clamp-2 text-[11px] text-muted-foreground">{latestUpdate}</p>
      ) : null}
    </div>
  );
  return to ? <Link to={to} className="block">{body}</Link> : body;
});

/* ─────────────── QuickActionCard ─────────────── */

export type QuickActionCardProps = {
  label: string;
  icon: LucideIcon;
  tone?: Tone;
  hint?: string;
  to?: string;
  onClick?: () => void;
  className?: string;
};

export const QuickActionCard = memo(function QuickActionCard({
  label, icon: Icon, tone = "brand", hint, to, onClick, className,
}: QuickActionCardProps) {
  const body = (
    <div className={cn(
      "group relative flex items-center gap-3 card-surface card-hover focus-ring p-3",
      className,
    )}>
      <div className={cn("grid size-9 shrink-0 place-items-center rounded-xl", TONE_SOFT[tone])}>
        <Icon className="size-4" aria-hidden />
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13px] font-semibold text-foreground">{label}</div>
        {hint ? <div className="truncate text-[10px] text-muted-foreground">{hint}</div> : null}
      </div>
      <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
    </div>
  );
  if (to) return <Link to={to} className="block">{body}</Link>;
  return (
    <button type="button" onClick={onClick} className="block w-full text-left">
      {body}
    </button>
  );
});

/* ─────────────── AchievementCard / WeakTopicCard ─────────────── */

export function AchievementCard({
  title, description, unlocked, icon: Icon = Trophy, className,
}: {
  title: string; description?: string; unlocked?: boolean;
  icon?: LucideIcon; className?: string;
}) {
  return (
    <div className={cn(
      "group relative overflow-hidden card-surface card-hover focus-ring p-3.5",
      !unlocked && "opacity-60",
      className,
    )}>
      <div className="flex items-center gap-3">
        <div className={cn(
          "grid size-10 shrink-0 place-items-center rounded-2xl",
          unlocked ? TONE_SOFT.amber : "bg-muted text-muted-foreground",
        )}>
          <Icon className="size-4" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-semibold text-foreground">{title}</div>
          {description ? (
            <div className="truncate text-[11px] text-muted-foreground">{description}</div>
          ) : null}
        </div>
        {unlocked ? <CategoryChip tone="amber">Unlocked</CategoryChip> : null}
      </div>
    </div>
  );
}

export function WeakTopicCard({
  topic, subject, accuracy, to, className,
}: { topic: string; subject: string; accuracy: number; to?: string; className?: string }) {
  const body = (
    <div className={cn(
      "group relative card-surface card-hover focus-ring p-3.5",
      className,
    )}>
      <CategoryChip tone="rose">Weak · {subject}</CategoryChip>
      <h3 className="mt-1.5 truncate text-[13px] font-semibold text-foreground">{topic}</h3>
      <div className="mt-1 flex items-center justify-between text-[11px] text-muted-foreground">
        <span>Accuracy</span>
        <span className="tabular-nums font-semibold text-foreground">{Math.round(accuracy)}%</span>
      </div>
      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-rose-500 transition-[width] duration-700 ease-out"
          style={{ width: `${Math.max(0, Math.min(100, accuracy))}%` }}
        />
      </div>
    </div>
  );
  return to ? <Link to={to} className="block">{body}</Link> : body;
}
