// Vacancy trend + hiring probability panel.

import { Briefcase } from "lucide-react";
import type { ExamInfo } from "@/lib/exam-catalog";

export function VacancyPanel({ exam }: { exam: ExamInfo }) {
  const years = [2019, 2020, 2021, 2022, 2023, 2024];
  const base = 900;
  const points = years.map((y, i) => ({
    year: y,
    posts: Math.round(base + i * 40 + Math.cos(i) * 80),
    applicants: Math.round((base + i * 40) * (80 + i * 5)),
  }));
  const maxPosts = Math.max(...points.map((p) => p.posts));

  return (
    <section aria-labelledby="vacancy-heading" className="rounded-3xl border border-border/70 bg-card p-5">
      <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest font-bold text-muted-foreground">
        <Briefcase className="size-3.5 text-primary" /> Vacancy trend
      </div>
      <h3 id="vacancy-heading" className="mt-1 font-heading text-xl font-bold">{exam.name} · posts released</h3>

      <div className="mt-5 grid grid-cols-6 gap-2 items-end h-36">
        {points.map((p) => {
          const h = (p.posts / maxPosts) * 100;
          return (
            <div key={p.year} className="flex flex-col items-center gap-1">
              <div className="text-[11px] tabular-nums font-bold">{p.posts}</div>
              <div
                className="w-full rounded-t-md bg-gradient-to-t from-emerald-500 to-teal-500"
                style={{ height: `${Math.max(h, 8)}%` }}
                aria-label={`${p.year}: ${p.posts} posts`}
              />
              <div className="text-[10px] text-muted-foreground tabular-nums">{p.year}</div>
            </div>
          );
        })}
      </div>

      <dl className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Stat label="Avg posts / year" value={String(Math.round(points.reduce((n, p) => n + p.posts, 0) / points.length))} />
        <Stat label="Latest posts" value={String(points[points.length - 1].posts)} />
        <Stat label="Applicants (latest)" value={fmt(points[points.length - 1].applicants)} />
        <Stat label="Hiring probability" value="Moderate" tone="text-amber-600" />
      </dl>
    </section>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-xl border border-border/60 bg-card/60 px-3 py-2">
      <dt className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">{label}</dt>
      <dd className={`mt-0.5 text-sm font-semibold ${tone ?? "text-foreground"}`}>{value}</dd>
    </div>
  );
}

function fmt(n: number) {
  if (n >= 1_00_000) return `${(n / 1_00_000).toFixed(1)}L`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return String(n);
}
