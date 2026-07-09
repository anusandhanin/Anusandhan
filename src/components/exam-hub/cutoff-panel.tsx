// Cutoff analysis — year-over-year trend with a category filter.
// Uses illustrative data until exam_cutoffs table is populated.

import { useState } from "react";
import { TrendingUp } from "lucide-react";
import type { ExamInfo } from "@/lib/exam-catalog";

const CATEGORIES = ["General", "OBC", "SC", "ST", "EWS"] as const;

const BASE: Record<string, number> = { General: 96, OBC: 92, SC: 84, ST: 80, EWS: 90 };

export function CutoffPanel({ exam }: { exam: ExamInfo }) {
  const [cat, setCat] = useState<(typeof CATEGORIES)[number]>("General");
  const years = [2019, 2020, 2021, 2022, 2023, 2024];
  const points = years.map((y, i) => ({
    year: y,
    cutoff: Math.round(BASE[cat] - 3 + Math.sin(i + cat.length) * 4 + i * 0.6),
  }));
  const max = Math.max(...points.map((p) => p.cutoff));
  const min = Math.min(...points.map((p) => p.cutoff)) - 4;

  return (
    <section aria-labelledby="cutoff-heading" className="rounded-3xl border border-border/70 bg-card p-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest font-bold text-muted-foreground">
            <TrendingUp className="size-3.5 text-primary" /> Cutoff analysis
          </div>
          <h3 id="cutoff-heading" className="mt-1 font-heading text-xl font-bold">{exam.name} — year on year</h3>
        </div>
        <div role="tablist" aria-label="Category" className="flex items-center gap-1 rounded-full border border-border/60 p-1 bg-muted/40">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              role="tab"
              aria-selected={cat === c}
              onClick={() => setCat(c)}
              className={[
                "px-3 h-7 rounded-full text-xs font-semibold transition",
                cat === c ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground",
              ].join(" ")}
            >{c}</button>
          ))}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-6 gap-2 items-end h-40">
        {points.map((p) => {
          const h = ((p.cutoff - min) / (max - min + 0.001)) * 100;
          return (
            <div key={p.year} className="flex flex-col items-center gap-1">
              <div className="text-[11px] tabular-nums font-bold">{p.cutoff}</div>
              <div
                className="w-full rounded-t-md bg-gradient-to-t from-indigo-500 to-violet-500"
                style={{ height: `${Math.max(h, 8)}%` }}
                aria-label={`${p.year}: ${p.cutoff}`}
              />
              <div className="text-[10px] text-muted-foreground tabular-nums">{p.year}</div>
            </div>
          );
        })}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        Predicted {new Date().getFullYear()} cutoff: <span className="font-semibold text-foreground">{points[points.length-1].cutoff + 1}±3</span> ·
        confidence Medium. Real cutoff history plugs in once the intelligence table is populated.
      </p>
    </section>
  );
}
