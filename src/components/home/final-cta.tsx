import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

export function FinalCTA() {
  return (
    <section className="max-w-7xl mx-auto px-6 lg:px-10 py-20 lg:py-28">
      <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-[oklch(0.55_0.19_240)] via-[oklch(0.48_0.20_268)] to-[oklch(0.55_0.22_300)] p-10 lg:p-16 text-center text-white shadow-brand">
        <div aria-hidden className="absolute inset-0 opacity-30 [background-image:radial-gradient(circle_at_20%_20%,white_0,transparent_35%),radial-gradient(circle_at_80%_80%,white_0,transparent_35%)]" />
        <h2 className="relative font-heading text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight">
          Ready to transform the way you study?
        </h2>
        <p className="relative mt-4 text-white/85 max-w-xl mx-auto">
          Join thousands of students who study smarter, not longer.
        </p>
        <div className="relative mt-8">
          <Link
            to="/auth"
            className="inline-flex items-center gap-2 h-12 px-7 rounded-full bg-white text-[oklch(0.48_0.20_268)] font-semibold shadow-lg hover:scale-[1.02] transition"
          >
            Start Learning Free <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
