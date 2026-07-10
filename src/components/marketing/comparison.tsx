import { Check, Minus } from "lucide-react";
import { Reveal } from "@/lib/motion";

type Cell = boolean | "partial";

const ROWS: { label: string; values: [Cell, Cell, Cell] }[] = [
  { label: "Structured notes",       values: [false, "partial", true] },
  { label: "PDF learning",           values: [false, "partial", true] },
  { label: "Flashcards",             values: [true,  false,     true] },
  { label: "Quiz generation",        values: [false, "partial", true] },
  { label: "Mock tests",             values: [false, false,     true] },
  { label: "Revision planning",      values: [false, false,     true] },
  { label: "Performance analytics",  values: [false, false,     true] },
  { label: "Learning history",       values: [false, false,     true] },
  { label: "Exam tracking",          values: [false, false,     true] },
  { label: "Weak-topic detection",   values: [false, false,     true] },
  { label: "Personalized guidance",  values: ["partial", "partial", true] },
  { label: "Daily study planner",    values: [false, false,     true] },
];

const COLS = ["Traditional study", "Generic AI chat", "Anusandhan"] as const;

function Mark({ v, highlight }: { v: Cell; highlight?: boolean }) {
  if (v === true) {
    return (
      <span
        className="mx-auto size-7 rounded-full grid place-items-center"
        style={{ background: highlight ? "var(--a-indigo)" : "var(--warm-ink)" }}
        aria-label="Included"
      >
        <Check className="size-4 text-white" strokeWidth={3} />
      </span>
    );
  }
  if (v === "partial") {
    return (
      <span
        className="mx-auto size-7 rounded-full grid place-items-center bg-[color:var(--warm-ink)]/[0.08]"
        aria-label="Partial"
      >
        <Minus className="size-4 text-[color:var(--warm-ink)]/60" strokeWidth={3} />
      </span>
    );
  }
  return <span className="mx-auto block size-7" aria-label="Not included" />;
}

export function MarketingComparison() {
  return (
    <section className="mk-section" style={{ background: "color-mix(in oklab, var(--a-cyan) 8%, var(--warm-bg))" }}>
      <div className="mk-container">
        <Reveal>
          <div className="max-w-3xl">
            <span className="mk-eyebrow"><span className="size-2 rounded-full" style={{ background: "var(--a-coral)" }} />Built for learning</span>
            <h2 className="mt-5 font-heading font-extrabold tracking-[-0.03em] text-[clamp(2rem,4.5vw,3.4rem)] leading-[1.02] text-[color:var(--warm-ink)]">
              Built for learning, <span className="italic text-[color:var(--a-coral)]">not just answers</span>.
            </h2>
            <p className="mt-5 text-[color:var(--warm-ink)]/70 text-[17px] max-w-2xl">
              Compare traditional studying, generic AI chatbots, and Anusandhan.
            </p>
          </div>
        </Reveal>

        <Reveal delay={120}>
          <div className="mt-12 overflow-hidden rounded-[28px] border border-black/5 bg-white" style={{ boxShadow: "var(--mk-shadow-2)" }}>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-black/5">
                    <th className="p-5 sm:p-6 text-[13px] uppercase tracking-widest font-bold text-[color:var(--warm-ink)]/50">
                      Capability
                    </th>
                    {COLS.map((c, i) => (
                      <th
                        key={c}
                        className={`p-5 sm:p-6 text-center text-[13px] uppercase tracking-widest font-bold ${
                          i === 2 ? "text-[color:var(--warm-ink)]" : "text-[color:var(--warm-ink)]/50"
                        }`}
                        style={i === 2 ? { background: "color-mix(in oklab, var(--a-indigo) 10%, white)" } : undefined}
                      >
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ROWS.map((row, ri) => (
                    <tr key={row.label} className={ri < ROWS.length - 1 ? "border-b border-black/[0.04]" : ""}>
                      <td className="p-4 sm:p-5 text-[15px] font-semibold text-[color:var(--warm-ink)] whitespace-nowrap">
                        {row.label}
                      </td>
                      {row.values.map((v, ci) => (
                        <td
                          key={ci}
                          className="p-4 sm:p-5 text-center"
                          style={ci === 2 ? { background: "color-mix(in oklab, var(--a-indigo) 6%, white)" } : undefined}
                        >
                          <Mark v={v} highlight={ci === 2} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
