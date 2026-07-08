import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type StageSectionProps = {
  eyebrow: string;
  title: string;
  description: string;
  bullets: { icon: LucideIcon; label: string }[];
  cta: { to: string; label: string };
  reverse?: boolean;
  accent: string; // oklch color
  mockup: ReactNode;
};

export function StageSection({ eyebrow, title, description, bullets, cta, reverse, accent, mockup }: StageSectionProps) {
  return (
    <section className="max-w-7xl mx-auto px-6 lg:px-10 py-14 lg:py-20">
      <div className={`grid lg:grid-cols-2 gap-10 lg:gap-16 items-center ${reverse ? "lg:[&>div:first-child]:order-2" : ""}`}>
        <div className="max-w-lg">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em]" style={{ color: accent }}>
            <span className="size-1.5 rounded-full" style={{ background: accent }} />
            {eyebrow}
          </div>
          <h2 className="mt-4 font-heading text-4xl sm:text-5xl font-bold tracking-tight text-foreground">
            {title}
          </h2>
          <p className="mt-4 text-muted-foreground leading-relaxed">{description}</p>
          <ul className="mt-6 space-y-3">
            {bullets.map((b) => (
              <li key={b.label} className="flex items-center gap-3">
                <span className="size-8 rounded-xl grid place-items-center" style={{ background: `color-mix(in oklch, ${accent} 12%, white)` }}>
                  <b.icon className="size-4" style={{ color: accent }} />
                </span>
                <span className="text-sm font-medium text-foreground">{b.label}</span>
              </li>
            ))}
          </ul>
          <Link
            to={cta.to}
            className="mt-8 inline-flex items-center gap-2 h-11 px-5 rounded-full text-sm font-semibold text-white transition hover:brightness-110"
            style={{ background: accent }}
          >
            {cta.label} <ArrowRight className="size-4" />
          </Link>
        </div>

        <div className="relative">
          <div
            className="absolute -inset-6 rounded-[2rem] opacity-40 blur-3xl -z-10"
            style={{ background: `radial-gradient(60% 60% at 50% 50%, ${accent}, transparent 70%)` }}
          />
          <div className="rounded-[2rem] bg-white shadow-soft border border-border p-6 lg:p-8">
            {mockup}
          </div>
        </div>
      </div>
    </section>
  );
}
