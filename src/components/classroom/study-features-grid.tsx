import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { MockTestsHeroCard } from "@/components/mock-tests/mock-tests-hero-card";
import {
  STUDY_FEATURES,
  StudyFeaturePinButton,
  readStudyFeatureActivity,
  writeStudyFeatureActivity,
  type StudyFeatureActivityMap,
  type StudyFeatureSlug,
} from "./study-feature-workspace";

export function StudyFeaturesGrid() {
  const [activity, setActivity] = useState<StudyFeatureActivityMap>({});

  useEffect(() => {
    setActivity(readStudyFeatureActivity());
  }, []);

  const features = useMemo(() => {
    return [...STUDY_FEATURES].sort((a, b) => {
      const aActivity = activity[a.slug] ?? {};
      const bActivity = activity[b.slug] ?? {};
      if (!!aActivity.pinned !== !!bActivity.pinned) return aActivity.pinned ? -1 : 1;
      const lastDelta = (bActivity.lastOpenedAt ?? 0) - (aActivity.lastOpenedAt ?? 0);
      if (lastDelta !== 0) return lastDelta;
      return STUDY_FEATURES.indexOf(a) - STUDY_FEATURES.indexOf(b);
    });
  }, [activity]);

  function togglePin(slug: StudyFeatureSlug) {
    const next = {
      ...activity,
      [slug]: {
        ...(activity[slug] ?? {}),
        pinned: !(activity[slug]?.pinned ?? false),
      },
    };
    setActivity(next);
    writeStudyFeatureActivity(next);
  }

  return (
    <section aria-label="Study Features" className="mt-8 space-y-4">
      <MockTestsHeroCard variant="classroom" />
      <div className="flex items-baseline justify-between mb-4 px-1">
        <div>
          <h2 className="font-heading text-xl font-black tracking-tight">Study Features</h2>
          <p className="text-xs text-muted-foreground mt-1">
            Study your way — every feature is a complete workspace, connected to your learning intelligence.
          </p>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {features.map((f) => {
          const featureActivity = activity[f.slug] ?? {};
          const progress = Math.min(96, f.baselineProgress + (featureActivity.visits ?? 0) * 8);
          return (
            <article
              key={f.slug}
              className="group rounded-3xl border border-border bg-card p-4 transition hover:border-foreground/20 hover:shadow-sm"
            >
              <div className="mb-3 flex items-start justify-between gap-3">
                <Link
                  to="/classroom/features/$feature"
                  params={{ feature: f.slug }}
                  className="flex min-w-0 items-center gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="grid size-10 shrink-0 place-items-center rounded-2xl bg-muted transition group-hover:bg-foreground group-hover:text-background">
                    <f.icon className="size-5" aria-hidden />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate font-heading text-sm font-extrabold">{f.shortLabel}</div>
                    <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{f.quickSummary}</p>
                  </div>
                </Link>
                <StudyFeaturePinButton slug={f.slug} pinned={!!featureActivity.pinned} onToggle={togglePin} />
              </div>

              <p className="min-h-9 text-xs text-muted-foreground line-clamp-2">{f.hero}</p>

              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between gap-3 text-[11px] font-semibold text-muted-foreground">
                  <span>Progress</span>
                  <span>{formatLastUsed(featureActivity.lastOpenedAt)}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted" aria-label={`${f.shortLabel} progress`}>
                  <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${progress}%` }} />
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2">
                <Link
                  to={f.primaryTo as any}
                  className="inline-flex h-9 items-center justify-center rounded-full bg-brand px-3 text-xs font-bold text-brand-foreground transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {f.primaryLabel}
                </Link>
                <Link
                  to="/classroom/features/$feature"
                  params={{ feature: f.slug }}
                  className="inline-flex h-9 items-center gap-1 rounded-full border border-border px-3 text-xs font-bold transition hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Workspace <ArrowRight className="size-3" aria-hidden />
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function formatLastUsed(value?: number) {
  if (!value) return "Not started";
  const diff = Date.now() - value;
  const minutes = Math.max(1, Math.round(diff / 60_000));
  if (minutes < 60) return `Last used ${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `Last used ${hours}h ago`;
  const days = Math.round(hours / 24);
  return `Last used ${days}d ago`;
}
