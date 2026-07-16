/**
 * RC3 Why Explainer — deterministic rationale renderer for any
 * recommendation. Callers pass structured signals; this ensures a
 * consistent, human "Why?" answer.
 */

export interface WhySignal {
  label: string;
  value?: string | number;
  weight?: number;             // 0..1 relative importance
}

export interface WhyRequest {
  title: string;
  signals: WhySignal[];
  cta?: string;
}

export interface WhyExplanation {
  headline: string;
  bullets: string[];
  cta?: string;
}

export function explainWhy(req: WhyRequest): WhyExplanation {
  const ranked = req.signals
    .slice()
    .sort((a, b) => (b.weight ?? 0.5) - (a.weight ?? 0.5))
    .slice(0, 5);
  const bullets = ranked.map((s) => {
    if (s.value === undefined) return s.label;
    return `${s.label}: ${typeof s.value === "number" ? formatNumber(s.value) : s.value}`;
  });
  return {
    headline: `Because ${bullets[0]?.toLowerCase() ?? "your recent activity suggests it"}`,
    bullets,
    cta: req.cta,
  };
}

function formatNumber(n: number): string {
  if (Number.isInteger(n)) return String(n);
  if (Math.abs(n) < 1) return `${(n * 100).toFixed(0)}%`;
  return n.toFixed(2);
}

/** Render as markdown for chat / cards. */
export function renderWhy(exp: WhyExplanation): string {
  const lines = [`**${exp.headline}**`];
  for (const b of exp.bullets) lines.push(`- ${b}`);
  if (exp.cta) lines.push(`\n_${exp.cta}_`);
  return lines.join("\n");
}
