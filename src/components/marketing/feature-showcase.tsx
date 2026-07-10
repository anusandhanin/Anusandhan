import { Link } from "@tanstack/react-router";
import { ArrowUpRight, FileText, Layers, HelpCircle, Network, Timer, GraduationCap } from "lucide-react";
import { useEffect, useState } from "react";
import mindmapImg from "@/assets/mindmap-illustration.png";
import { Reveal, useReveal } from "@/lib/motion";


type Feature = {
  key: string;
  eyebrow: string;
  title: string;
  desc: string;
  bullets: string[];
  cta: { label: string; to: string };
  color: string;
  ink: string;
  Icon: React.ComponentType<{ className?: string }>;
  preview: React.ReactNode;
};

const FEATURES: Feature[] = [
  {
    key: "notes",
    eyebrow: "AI Notes",
    title: "Turn any chapter into notes that actually make sense.",
    desc: "Upload a PDF, paste a topic, or pick a chapter — Anusandhan writes clean, structured notes with examples, formulas and diagrams.",
    bullets: ["Auto-outline & headings", "Highlighted key ideas", "Instant summaries"],
    cta: { label: "See AI Notes", to: "/classroom" },
    color: "var(--a-lime)",
    ink: "var(--a-lime-ink)",
    Icon: FileText,
    preview: <NotesPreview />,
  },
  {
    key: "flashcards",
    eyebrow: "Flashcards",
    title: "Remember longer, not just cram harder.",
    desc: "Spaced-repetition flashcards created from your notes and chapters — reviewed exactly when you're about to forget.",
    bullets: ["Auto-generated from notes", "Smart daily review queue", "Tap to flip, swipe to grade"],
    cta: { label: "Try flashcards", to: "/classroom" },
    color: "var(--a-cyan)",
    ink: "var(--a-cyan-ink)",
    Icon: Layers,
    preview: <FlashcardPreview />,
  },
  {
    key: "quiz",
    eyebrow: "Quiz Generator",
    title: "Practice questions, generated in seconds.",
    desc: "Pick a chapter, pick a difficulty. Get an unlimited supply of MCQs, short answers and long questions — with explanations.",
    bullets: ["MCQ / short / long", "Adaptive difficulty", "Step-by-step solutions"],
    cta: { label: "Generate a quiz", to: "/exam-hub" },
    color: "var(--a-orange)",
    ink: "var(--a-orange-ink)",
    Icon: HelpCircle,
    preview: <QuizPreview />,
  },
  {
    key: "mindmap",
    eyebrow: "Mind Maps",
    title: "See the whole chapter, at a glance.",
    desc: "Visual mind maps built from any topic — perfect for last-minute revision and connecting ideas across chapters.",
    bullets: ["One-click generation", "Zoom, pan, expand", "Export as PNG"],
    cta: { label: "Open mind maps", to: "/classroom" },
    color: "var(--a-coral)",
    ink: "var(--a-coral-ink)",
    Icon: Network,
    preview: <MindmapPreview />,
  },
  {
    key: "mocks",
    eyebrow: "Mock Tests",
    title: "Full-length mocks, tuned to your exam.",
    desc: "Board, JEE, NEET, UPSC. Timed papers, real difficulty, detailed analytics after every attempt.",
    bullets: ["Timed with real papers", "Topic-wise accuracy", "Rank & leaderboards"],
    cta: { label: "Start a mock", to: "/exam-hub" },
    color: "var(--a-yellow)",
    ink: "var(--a-yellow-ink)",
    Icon: Timer,
    preview: <MockPreview />,
  },
  {
    key: "raman",
    eyebrow: "Raman · AI Tutor",
    title: "A patient tutor who explains your way.",
    desc: "Ask Raman anything — from a doubt in class, to a confusing paragraph, to \"explain this like I'm 12\". Voice, text, PDFs, whiteboard — all in one.",
    bullets: ["Voice + text + whiteboard", "PDF-aware answers", "Never judges, always kind"],
    cta: { label: "Meet Raman", to: "/raman" },
    color: "var(--a-blue)",
    ink: "var(--a-blue-ink)",
    Icon: GraduationCap,
    preview: <RamanPreview />,
  },
];

export function FeatureShowcase() {
  return (
    <section className="mk-section" style={{ background: "var(--warm-bg)" }}>
      <div className="mk-container">
        <Reveal>
          <div className="max-w-2xl">
            <span className="mk-eyebrow"><span className="size-2 rounded-full" style={{ background: "var(--a-coral)" }} />Everything you need to learn</span>
            <h2 className="mt-5 font-heading text-[color:var(--warm-ink)] font-extrabold tracking-[-0.03em] text-[clamp(2rem,4.5vw,3.6rem)] leading-[1.02]">
              Six tools. One quiet workspace. <span className="text-[color:var(--warm-ink)]/50">Zero cramming.</span>
            </h2>
          </div>
        </Reveal>

        <div className="mt-14 space-y-10 sm:space-y-14">
          {FEATURES.map((f, i) => (
            <FeatureRow key={f.key} f={f} reverse={i % 2 === 1} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}

function FeatureRow({ f, reverse, index }: { f: Feature; reverse: boolean; index: number }) {
  const [ref, visible] = useReveal<HTMLElement>();
  return (
    <article
      ref={ref as React.Ref<HTMLElement>}
      className="group relative overflow-hidden rounded-[36px] p-6 sm:p-10 lg:p-14 transition-all duration-500"
      style={{
        background: `color-mix(in oklab, ${f.color} 40%, white)`,
        opacity: visible ? 1 : 0,
        transform: visible ? "translateY(0)" : "translateY(24px)",
        transition: `opacity 520ms cubic-bezier(0.16,1,0.3,1) ${index * 60}ms, transform 560ms cubic-bezier(0.16,1,0.3,1) ${index * 60}ms, box-shadow 240ms cubic-bezier(0.16,1,0.3,1)`,
        boxShadow: "var(--mk-shadow-2)",
      }}
      onMouseEnter={(e) => { e.currentTarget.style.boxShadow = "var(--mk-shadow-4)"; }}
      onMouseLeave={(e) => { e.currentTarget.style.boxShadow = "var(--mk-shadow-2)"; }}
    >
      <div className="pointer-events-none absolute -top-16 -right-16 size-64 mk-blob opacity-70" style={{ background: `color-mix(in oklab, ${f.color} 70%, white)` }} />
      <div className={`relative grid gap-10 lg:gap-14 items-center ${reverse ? "lg:grid-cols-[1fr_1.05fr]" : "lg:grid-cols-[1.05fr_1fr]"}`}>
        <div className={reverse ? "lg:order-2" : ""}>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/80 backdrop-blur border border-black/5 text-[11px] font-bold tracking-widest uppercase" style={{ color: f.ink }}>
            <span className="mk-nudge-hover inline-flex"><f.Icon className="size-3.5" /></span> {f.eyebrow}
          </div>
          <h3 className="mt-5 font-heading font-extrabold tracking-[-0.03em] text-[clamp(1.6rem,3vw,2.6rem)] leading-[1.05] text-[color:var(--warm-ink)]">
            {f.title}
          </h3>
          <p className="mt-4 text-[16px] sm:text-[17px] leading-relaxed text-[color:var(--warm-ink)]/75 max-w-[36rem]">
            {f.desc}
          </p>
          <ul className="mt-6 space-y-2.5 text-[15px] text-[color:var(--warm-ink)]/85">
            {f.bullets.map((b) => (
              <li key={b} className="flex items-center gap-3">
                <span className="size-1.5 rounded-full" style={{ background: f.ink }} />
                {b}
              </li>

            ))}
          </ul>
          <Link to={f.cta.to} className="mt-8 inline-flex items-center gap-2 h-12 px-5 rounded-full bg-[color:var(--warm-ink)] text-white text-[14px] font-semibold hover:-translate-y-0.5 transition">
            {f.cta.label}
            <ArrowUpRight className="size-4" />
          </Link>
        </div>
        <div className={reverse ? "lg:order-1" : ""}>
          {f.preview}
        </div>
      </div>
    </article>
  );
}

/* ---------- Preview mockups (inline SVG / DOM, no images) ---------- */

function DeviceFrame({ children, tint }: { children: React.ReactNode; tint?: string }) {
  return (
    <div className="relative">
      <div className="absolute -inset-3 rounded-[32px] opacity-70 blur-2xl" style={{ background: tint ?? "white" }} />
      <div className="relative rounded-[24px] bg-white border border-black/5 shadow-[0_30px_60px_-32px_rgba(20,20,40,0.35)] overflow-hidden">
        <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-black/5 bg-white/70">
          <span className="size-2.5 rounded-full bg-[oklch(0.85_0.14_25)]" />
          <span className="size-2.5 rounded-full bg-[oklch(0.9_0.15_90)]" />
          <span className="size-2.5 rounded-full bg-[oklch(0.8_0.14_150)]" />
        </div>
        {children}
      </div>
    </div>
  );
}

function NotesPreview() {
  const lines = [
    "Chlorophyll captures light in the thylakoid membrane.",
    "Photons excite electrons through Photosystem II & I.",
    "The electron transport chain builds an H⁺ gradient.",
    "ATP synthase uses that gradient to make ATP.",
  ];
  const [step, setStep] = useState(0);
  const [chars, setChars] = useState(0);
  useEffect(() => {
    const line = lines[step] ?? "";
    if (chars < line.length) {
      const t = setTimeout(() => setChars((c) => c + 1), 22);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => {
      if (step < lines.length - 1) { setStep((s) => s + 1); setChars(0); }
      else { setStep(0); setChars(0); }
    }, 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, chars]);

  return (
    <DeviceFrame tint="color-mix(in oklab, var(--a-lime) 40%, white)">
      <div className="p-6 font-body min-h-[300px]">
        <div className="text-[11px] uppercase tracking-widest text-[color:var(--warm-ink)]/50">Chapter 3 · Photosynthesis</div>
        <h4 className="mt-1 font-heading text-xl font-extrabold text-[color:var(--warm-ink)]">The light reactions</h4>
        <ul className="mt-4 space-y-2 text-[14px] leading-relaxed text-[color:var(--warm-ink)]/85">
          {lines.map((l, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <span className="mt-2 size-1.5 rounded-full shrink-0" style={{ background: i <= step ? "var(--a-lime-ink)" : "color-mix(in oklab, var(--warm-ink) 15%, white)" }} />
              <span>
                {i < step ? l : i === step ? l.slice(0, chars) : ""}
                {i === step && <span className="mk-caret" style={{ color: "var(--a-lime-ink)" }} />}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-5 rounded-2xl p-4 transition-opacity duration-500" style={{ background: "color-mix(in oklab, var(--a-yellow) 45%, white)", opacity: step >= lines.length - 1 ? 1 : 0.5 }}>
          <div className="text-[11px] font-bold uppercase tracking-widest text-[color:var(--warm-ink)]/60">Key idea</div>
          <div className="mt-1 text-sm text-[color:var(--warm-ink)]">Light → ATP + NADPH, powering the Calvin cycle.</div>
        </div>
      </div>
    </DeviceFrame>
  );
}

function FlashcardPreview() {
  const cards = [
    { q: "What is ATP?", a: "Adenosine triphosphate — the cell's energy currency.", c: "var(--a-cyan)" },
    { q: "Define enzyme.", a: "A protein that speeds up a specific biochemical reaction.", c: "var(--a-lime)" },
    { q: "Newton's 2nd law?", a: "F = m × a — force equals mass times acceleration.", c: "var(--a-coral)" },
  ];
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  useEffect(() => {
    const t1 = setTimeout(() => setFlipped(true), 1600);
    const t2 = setTimeout(() => { setFlipped(false); setIdx((i) => (i + 1) % cards.length); }, 4200);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [idx, cards.length]);

  return (
    <div className="relative h-[300px] sm:h-[340px] [perspective:1200px]">
      {[2, 1, 0].map((offset) => {
        const cardIdx = (idx + offset) % cards.length;
        const card = cards[cardIdx];
        const isTop = offset === 0;
        return (
          <div
            key={offset}
            className="absolute inset-x-0 mx-auto max-w-[320px]"
            style={{
              top: 20 + offset * 8,
              zIndex: 10 - offset,
              transform: `translateY(${offset * 6}px) scale(${1 - offset * 0.04}) rotate(${(offset === 0 ? -2 : offset === 1 ? 3 : -5)}deg)`,
              opacity: 1 - offset * 0.15,
              transition: "transform 400ms cubic-bezier(0.16,1,0.3,1), opacity 400ms",
            }}
          >
            <div
              className="relative rounded-3xl border border-black/5 p-6 min-h-[180px] [transform-style:preserve-3d]"
              style={{
                boxShadow: "var(--mk-shadow-3)",
                background: card.c,
                transform: isTop && flipped ? "rotateY(180deg)" : "rotateY(0deg)",
                transition: "transform 700ms cubic-bezier(0.6, 0.05, 0.4, 0.95)",
              }}
            >
              <div className="[backface-visibility:hidden]">
                <div className="text-[11px] font-bold uppercase tracking-widest text-[color:var(--warm-ink)]/60">Question</div>
                <div className="mt-3 font-heading text-2xl font-extrabold text-[color:var(--warm-ink)]">{card.q}</div>
                <div className="mt-6 flex gap-2">
                  {["Again","Hard","Good","Easy"].map((l, j) => (
                    <div key={l} className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${j === 2 ? "bg-[color:var(--warm-ink)] text-white" : "bg-white/70 text-[color:var(--warm-ink)]/70"}`}>{l}</div>
                  ))}
                </div>
              </div>
              <div className="absolute inset-0 p-6 [transform:rotateY(180deg)] [backface-visibility:hidden]">
                <div className="text-[11px] font-bold uppercase tracking-widest text-[color:var(--warm-ink)]/60">Answer</div>
                <div className="mt-3 font-heading text-[18px] font-extrabold text-[color:var(--warm-ink)] leading-snug">{card.a}</div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function QuizPreview() {
  const options = [
    { t: "Velocity", ok: false },
    { t: "Displacement", ok: false },
    { t: "Speed", ok: true },
    { t: "Acceleration", ok: false },
  ];
  const [hover, setHover] = useState(-1);
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    let i = 0;
    const iv = setInterval(() => {
      i = (i + 1) % (options.length + 2);
      if (i < options.length) { setHover(i); setLocked(false); }
      else if (i === options.length) { setHover(2); setLocked(true); }
      else { setHover(-1); setLocked(false); }
    }, 900);
    return () => clearInterval(iv);
  }, []);
  return (
    <DeviceFrame tint="color-mix(in oklab, var(--a-orange) 40%, white)">
      <div className="p-6 font-body">
        <div className="flex items-center justify-between text-[11px]">
          <span className="uppercase tracking-widest text-[color:var(--warm-ink)]/50">Question 4 / 10</span>
          <span className="font-bold text-[color:var(--warm-ink)] tabular-nums">02:14</span>
        </div>
        <h4 className="mt-3 font-heading text-lg font-extrabold text-[color:var(--warm-ink)]">Which of these is a scalar quantity?</h4>
        <div className="mt-4 space-y-2">
          {options.map((o, i) => {
            const isHover = hover === i;
            const isRight = locked && o.ok;
            const active = isRight || (isHover && !locked);
            return (
              <div
                key={o.t}
                className="flex items-center justify-between rounded-2xl border px-4 py-3 text-sm transition-all duration-200"
                style={{
                  borderColor: active ? "transparent" : "rgba(0,0,0,0.06)",
                  background: active ? "var(--a-orange-ink)" : "white",
                  color: active ? "white" : "var(--warm-ink)",
                  transform: active ? "translateX(4px)" : "translateX(0)",
                }}
              >
                <span>{o.t}</span>
                <span className="size-5 rounded-full grid place-items-center transition-colors" style={{ background: active ? "white" : "rgba(0,0,0,0.06)" }}>
                  {isRight && <svg width="10" height="10" viewBox="0 0 10 10"><path d="M1 5 L4 8 L9 2" stroke="var(--a-orange-ink)" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </DeviceFrame>
  );
}

function MindmapPreview() {
  return (
    <div className="relative rounded-[28px] overflow-hidden bg-white border border-black/5" style={{ boxShadow: "var(--mk-shadow-3)" }}>
      <img src={mindmapImg} alt="Colorful mind map preview" width={1200} height={912} loading="lazy" className="w-full h-auto" />
    </div>
  );
}

function MockPreview() {
  const [ref, visible] = useReveal<HTMLDivElement>();
  const points = "0,45 25,38 50,30 75,32 100,22 125,26 150,14 175,18 200,10";
  return (
    <div ref={ref}>
    <DeviceFrame tint="color-mix(in oklab, var(--a-yellow) 45%, white)">
      <div className="p-6 font-body">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[11px] uppercase tracking-widest text-[color:var(--warm-ink)]/50">Mock Test 12</div>
            <div className="font-heading text-lg font-extrabold text-[color:var(--warm-ink)]">Physics · Mechanics</div>
          </div>
          <ProgressRing value={visible ? 82 : 0} color="var(--a-yellow-ink)" />
        </div>
        <div className="mt-5 grid grid-cols-3 gap-3 text-center">
          {[
            { k: "Attempted", v: "58/60" },
            { k: "Accuracy", v: "82%" },
            { k: "Rank", v: "#412" },
          ].map((s, i) => (
            <div
              key={s.k}
              className="rounded-2xl bg-white border border-black/5 p-3"
              style={{
                opacity: visible ? 1 : 0,
                transform: visible ? "translateY(0)" : "translateY(8px)",
                transition: `all 400ms cubic-bezier(0.16,1,0.3,1) ${300 + i * 90}ms`,
              }}
            >
              <div className="text-[10px] uppercase tracking-widest text-[color:var(--warm-ink)]/50">{s.k}</div>
              <div className="mt-0.5 font-heading text-base font-extrabold text-[color:var(--warm-ink)]">{s.v}</div>
            </div>
          ))}
        </div>
        <div className="mt-5 h-24 rounded-2xl bg-[color:var(--warm-ink)]/[0.03] p-3">
          <svg viewBox="0 0 200 60" className="w-full h-full" preserveAspectRatio="none">
            <polyline
              points={points}
              stroke="var(--a-yellow-ink)"
              strokeWidth="3"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{
                strokeDasharray: 320,
                strokeDashoffset: visible ? 0 : 320,
                transition: "stroke-dashoffset 1600ms cubic-bezier(0.16,1,0.3,1) 200ms",
              }}
            />
          </svg>
        </div>
      </div>
    </DeviceFrame>
    </div>
  );
}

function ProgressRing({ value, color }: { value: number; color: string }) {
  const r = 22, c = 2 * Math.PI * r;
  return (
    <svg width="56" height="56" viewBox="0 0 56 56">
      <circle cx="28" cy="28" r={r} stroke="rgba(0,0,0,0.08)" strokeWidth="6" fill="none" />
      <circle cx="28" cy="28" r={r} stroke={color} strokeWidth="6" fill="none" strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - value / 100)}
        transform="rotate(-90 28 28)"
        style={{ transition: "stroke-dashoffset 1200ms cubic-bezier(0.16,1,0.3,1) 300ms" }}
      />
      <text x="28" y="32" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--warm-ink)">{value}%</text>
    </svg>
  );
}


function RamanPreview() {
  return (
    <DeviceFrame tint="color-mix(in oklab, var(--a-blue) 40%, white)">
      <div className="p-5 font-body">
        <div className="flex items-start gap-3">
          <div className="size-8 rounded-full grid place-items-center text-white text-xs font-bold shrink-0" style={{ background: "var(--a-blue)" }}>R</div>
          <div className="rounded-2xl px-4 py-3 text-[13px] leading-relaxed text-[color:var(--warm-ink)]" style={{ background: "color-mix(in oklab, var(--a-blue) 20%, white)" }}>
            Sure — think of Newton's second law as: <b>Force = how hard you push × how much stuff you're pushing</b>. Want a quick example with a football?
          </div>
        </div>
        <div className="mt-4 flex justify-end">
          <div className="rounded-2xl px-4 py-3 text-[13px] max-w-[80%] bg-[color:var(--warm-ink)] text-white">
            Yes please, and show me the equation too.
          </div>
        </div>
        <div className="mt-5 flex items-center gap-2 rounded-full border border-black/5 bg-white/80 px-3 py-2">
          <div className="flex gap-1">
            {[3,7,4,9,5,8,3].map((h, i) => <span key={i} className="w-0.5 rounded-full" style={{ height: h*2, background: "var(--a-blue)" }} />)}
          </div>
          <span className="text-xs text-[color:var(--warm-ink)]/60">Raman is speaking…</span>
        </div>
      </div>
    </DeviceFrame>
  );
}
