import { Link } from "@tanstack/react-router";
import { ArrowUpRight, FileText, Layers, HelpCircle, Network, Timer, GraduationCap, Shuffle, RotateCcw, Send } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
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
    title: "Upload a chapter. Get notes you'd actually study from.",
    desc: "Drop a PDF or paste a topic. In a minute, you have clean headings, highlighted key ideas, worked examples and a one-line summary — laid out the way a good teacher would explain it.",
    bullets: ["Auto-outline & headings", "Highlighted key ideas", "One-line chapter summary"],
    cta: { label: "Generate notes", to: "/classroom" },
    color: "var(--a-lime)",
    ink: "var(--a-lime-ink)",
    Icon: FileText,
    preview: <NotesPreview />,
  },
  {
    key: "flashcards",
    eyebrow: "Flashcards",
    title: "Revise the things you're about to forget — not the ones you already know.",
    desc: "Anusandhan builds flashcards from your own notes and shows them right before your brain lets go. Flip a card, tell us how it felt, we handle the rest.",
    bullets: ["Made from your notes", "Spaced by how you rate them", "Tap to flip, one hand"],
    cta: { label: "Try a flashcard", to: "/classroom" },
    color: "var(--a-cyan)",
    ink: "var(--a-cyan-ink)",
    Icon: Layers,
    preview: <FlashcardPreview />,
  },
  {
    key: "quiz",
    eyebrow: "Quiz Generator",
    title: "The fastest way to know what you actually understand.",
    desc: "Pick a chapter, pick a difficulty. You get real questions with real explanations — so a wrong answer becomes a lesson, not a guess.",
    bullets: ["MCQ · short · long", "Adaptive difficulty", "Step-by-step solutions"],
    cta: { label: "Answer a question", to: "/exam-hub" },
    color: "var(--a-orange)",
    ink: "var(--a-orange-ink)",
    Icon: HelpCircle,
    preview: <QuizPreview />,
  },
  {
    key: "mindmap",
    eyebrow: "Mind Maps",
    title: "See the whole chapter in a single glance.",
    desc: "Perfect for the night before a test. Expand a branch to dive deeper, collapse it to keep your head clear.",
    bullets: ["Click to expand branches", "Zoom, pan, rearrange", "Export as PNG"],
    cta: { label: "Explore a mind map", to: "/classroom" },
    color: "var(--a-coral)",
    ink: "var(--a-coral-ink)",
    Icon: Network,
    preview: <MindmapPreview />,
  },
  {
    key: "mocks",
    eyebrow: "Mock Tests",
    title: "Know exactly where you stand, before the exam does.",
    desc: "Board, JEE, NEET, UPSC — timed, real difficulty, honest analytics. See topic-wise accuracy, weak areas, and how you compare with peers.",
    bullets: ["Timed with real papers", "Topic-wise accuracy", "Rank & leaderboards"],
    cta: { label: "Take a mock", to: "/exam-hub" },
    color: "var(--a-yellow)",
    ink: "var(--a-yellow-ink)",
    Icon: Timer,
    preview: <MockPreview />,
  },
  {
    key: "raman",
    eyebrow: "Raman · your tutor",
    title: "A tutor who never sighs when you ask again.",
    desc: "Stuck on a line? Ask Raman. He'll explain it your way — with an example, a diagram, or a story — and he'll wait as long as you need.",
    bullets: ["Voice, text, whiteboard", "Reads your PDFs with you", "Never rushes, never judges"],
    cta: { label: "Talk to Raman", to: "/raman" },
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
            <span className="mk-eyebrow"><span className="size-2 rounded-full" style={{ background: "var(--a-coral)" }} />A guided tour, not a brochure</span>
            <h2 className="mt-5 font-heading text-[color:var(--warm-ink)] font-extrabold tracking-[-0.03em] text-[clamp(2rem,4.5vw,3.6rem)] leading-[1.02]">
              Six tools you can try right here. <span className="text-[color:var(--warm-ink)]/50">No sign-up needed.</span>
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
          <div className="mt-8 flex items-center gap-3">
            <Link to={f.cta.to} className="inline-flex items-center gap-2 h-12 px-5 rounded-full bg-[color:var(--warm-ink)] text-white text-[14px] font-semibold hover:-translate-y-0.5 transition">
              {f.cta.label}
              <ArrowUpRight className="size-4" />
            </Link>
            <span className="text-[12px] text-[color:var(--warm-ink)]/50">Try it on the right →</span>
          </div>
        </div>
        <div className={reverse ? "lg:order-1" : ""}>
          {f.preview}
        </div>
      </div>
    </article>
  );
}

/* ---------- Interactive previews ---------- */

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

/* Notes — click headings to expand, click a sentence to highlight */
function NotesPreview() {
  const sections = [
    {
      h: "The light reactions",
      lines: [
        "Chlorophyll captures light in the thylakoid membrane.",
        "Photons excite electrons through Photosystem II & I.",
        "ATP synthase uses the H⁺ gradient to make ATP.",
      ],
    },
    {
      h: "The Calvin cycle",
      lines: [
        "CO₂ is fixed by RuBisCO into a 3-carbon molecule.",
        "ATP and NADPH from the light reactions power the cycle.",
        "Glucose is built, one carbon at a time.",
      ],
    },
  ];
  const [open, setOpen] = useState<Record<number, boolean>>({ 0: true });
  const [hl, setHl] = useState<string | null>(null);

  return (
    <DeviceFrame tint="color-mix(in oklab, var(--a-lime) 40%, white)">
      <div className="p-6 font-body min-h-[320px]">
        <div className="text-[11px] uppercase tracking-widest text-[color:var(--warm-ink)]/50">Chapter 3 · Photosynthesis</div>
        {sections.map((s, i) => {
          const isOpen = !!open[i];
          return (
            <div key={s.h} className="mt-3 border-t border-black/5 first:border-t-0 first:mt-1">
              <button
                type="button"
                onClick={() => setOpen((o) => ({ ...o, [i]: !o[i] }))}
                className="w-full flex items-center justify-between gap-4 py-3 text-left"
              >
                <span className="font-heading text-[15px] sm:text-base font-extrabold text-[color:var(--warm-ink)]">{s.h}</span>
                <span
                  className="size-6 rounded-full grid place-items-center text-[color:var(--warm-ink)] transition-transform"
                  style={{ background: "color-mix(in oklab, var(--a-lime) 70%, white)", transform: isOpen ? "rotate(45deg)" : "rotate(0)" }}
                  aria-hidden
                >
                  +
                </span>
              </button>
              <div
                className="grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                style={{ gridTemplateRows: isOpen ? "1fr" : "0fr" }}
              >
                <ul className="overflow-hidden space-y-2 pb-3 text-[14px] leading-relaxed text-[color:var(--warm-ink)]/85">
                  {s.lines.map((l) => (
                    <li key={l} className="flex items-start gap-2.5">
                      <span className="mt-2 size-1.5 rounded-full shrink-0" style={{ background: "var(--a-lime-ink)" }} />
                      <button
                        type="button"
                        onClick={() => setHl(hl === l ? null : l)}
                        className="text-left rounded-md px-1 -mx-1 transition-colors"
                        style={{ background: hl === l ? "color-mix(in oklab, var(--a-yellow) 60%, white)" : "transparent" }}
                      >
                        {l}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
        <div className="mt-4 text-[11px] text-[color:var(--warm-ink)]/50">Tip: click a heading to expand · tap a line to highlight</div>
      </div>
    </DeviceFrame>
  );
}

/* Flashcards — click to flip, Easy/Hard/Again advances */
function FlashcardPreview() {
  const cards = useMemo(() => [
    { q: "What is ATP?", a: "Adenosine triphosphate — the cell's energy currency.", c: "var(--a-cyan)" },
    { q: "Define enzyme.", a: "A protein that speeds up a specific biochemical reaction.", c: "var(--a-lime)" },
    { q: "Newton's 2nd law?", a: "F = m × a — force equals mass times acceleration.", c: "var(--a-coral)" },
    { q: "What is osmosis?", a: "Water moving across a membrane from low to high solute concentration.", c: "var(--a-yellow)" },
  ], []);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const card = cards[idx % cards.length];

  const grade = (label: string) => {
    setFlipped(false);
    setReviewed((r) => r + 1);
    setTimeout(() => setIdx((i) => i + 1), 220);
    void label;
  };
  const shuffle = () => { setFlipped(false); setIdx((i) => i + 2); };

  return (
    <div className="relative">
      <div className="relative h-[300px] sm:h-[320px] [perspective:1200px] mx-auto max-w-[340px]">
        <button
          type="button"
          onClick={() => setFlipped((f) => !f)}
          className="absolute inset-0 rounded-3xl border border-black/5 p-6 [transform-style:preserve-3d] text-left"
          style={{
            boxShadow: "var(--mk-shadow-3)",
            background: card.c,
            transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
            transition: "transform 700ms cubic-bezier(0.6, 0.05, 0.4, 0.95)",
          }}
          aria-label="Flip flashcard"
        >
          <div className="[backface-visibility:hidden]">
            <div className="text-[11px] font-bold uppercase tracking-widest text-[color:var(--warm-ink)]/60">Question · tap to flip</div>
            <div className="mt-3 font-heading text-2xl font-extrabold text-[color:var(--warm-ink)]">{card.q}</div>
          </div>
          <div className="absolute inset-0 p-6 [transform:rotateY(180deg)] [backface-visibility:hidden]">
            <div className="text-[11px] font-bold uppercase tracking-widest text-[color:var(--warm-ink)]/60">Answer · tap to flip back</div>
            <div className="mt-3 font-heading text-[18px] font-extrabold text-[color:var(--warm-ink)] leading-snug">{card.a}</div>
          </div>
        </button>
      </div>
      <div className="mt-5 flex items-center justify-between gap-3">
        <div className="flex gap-2">
          {["Again", "Hard", "Good", "Easy"].map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => grade(l)}
              className="text-[11px] font-bold px-3 py-2 rounded-full bg-white border border-black/5 text-[color:var(--warm-ink)] hover:-translate-y-0.5 transition"
            >
              {l}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={shuffle}
          className="inline-flex items-center gap-1.5 text-[11px] font-bold px-3 py-2 rounded-full bg-[color:var(--warm-ink)] text-white"
        >
          <Shuffle className="size-3" /> Shuffle
        </button>
      </div>
      <div className="mt-2 text-[11px] text-[color:var(--warm-ink)]/50 text-center">{reviewed} reviewed in this session</div>
    </div>
  );
}

/* Quiz — pick an option, get an explanation */
function QuizPreview() {
  const q = {
    text: "Which of these is a scalar quantity?",
    options: [
      { t: "Velocity", ok: false, why: "Velocity has a direction — that makes it a vector." },
      { t: "Displacement", ok: false, why: "Displacement is a vector too — it points from A to B." },
      { t: "Speed", ok: true, why: "Speed only has magnitude, no direction — that's a scalar." },
      { t: "Acceleration", ok: false, why: "Acceleration is a vector — change in velocity has direction." },
    ],
  };
  const [pick, setPick] = useState<number | null>(null);
  const reset = () => setPick(null);

  return (
    <DeviceFrame tint="color-mix(in oklab, var(--a-orange) 40%, white)">
      <div className="p-6 font-body">
        <div className="flex items-center justify-between text-[11px]">
          <span className="uppercase tracking-widest text-[color:var(--warm-ink)]/50">Question 4 / 10 · Physics</span>
          <span className="font-bold text-[color:var(--warm-ink)] tabular-nums">02:14</span>
        </div>
        <h4 className="mt-3 font-heading text-lg font-extrabold text-[color:var(--warm-ink)]">{q.text}</h4>
        <div className="mt-4 space-y-2">
          {q.options.map((o, i) => {
            const chosen = pick === i;
            const showState = pick !== null;
            const correct = showState && o.ok;
            const wrong = showState && chosen && !o.ok;
            const bg = correct ? "var(--a-lime-ink)" : wrong ? "var(--a-orange-ink)" : chosen ? "var(--warm-ink)" : "white";
            const fg = correct || wrong || chosen ? "white" : "var(--warm-ink)";
            return (
              <button
                key={o.t}
                type="button"
                disabled={pick !== null}
                onClick={() => setPick(i)}
                className="w-full flex items-center justify-between rounded-2xl border px-4 py-3 text-sm transition-all duration-200 text-left disabled:cursor-default"
                style={{
                  borderColor: "rgba(0,0,0,0.06)",
                  background: bg,
                  color: fg,
                  transform: chosen || correct ? "translateX(4px)" : "translateX(0)",
                }}
              >
                <span>{o.t}</span>
                <span className="size-5 rounded-full grid place-items-center" style={{ background: correct || wrong || chosen ? "white" : "rgba(0,0,0,0.06)" }}>
                  {correct && <svg width="10" height="10" viewBox="0 0 10 10"><path d="M1 5 L4 8 L9 2" stroke="var(--a-lime-ink)" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                  {wrong && <span className="text-[10px] font-bold text-[color:var(--a-orange-ink)]">×</span>}
                </span>
              </button>
            );
          })}
        </div>
        {pick !== null && (
          <div className="mt-4 rounded-2xl p-4 animate-in fade-in slide-in-from-bottom-2 duration-300" style={{ background: "color-mix(in oklab, var(--a-yellow) 45%, white)" }}>
            <div className="text-[11px] font-bold uppercase tracking-widest text-[color:var(--warm-ink)]/60">Why</div>
            <div className="mt-1 text-sm text-[color:var(--warm-ink)]">{q.options[pick].why}</div>
            <button type="button" onClick={reset} className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-bold text-[color:var(--warm-ink)]/70 hover:text-[color:var(--warm-ink)]">
              <RotateCcw className="size-3" /> Try another
            </button>
          </div>
        )}
      </div>
    </DeviceFrame>
  );
}

/* Mind map — click a node to expand */
function MindmapPreview() {
  type Node = { id: string; label: string; x: number; y: number; parent?: string; color: string };
  const base: Node[] = [
    { id: "root", label: "Photosynthesis", x: 200, y: 170, color: "var(--a-coral)" },
    { id: "light", label: "Light reactions", x: 70, y: 90, parent: "root", color: "var(--a-lime)" },
    { id: "calvin", label: "Calvin cycle", x: 340, y: 90, parent: "root", color: "var(--a-cyan)" },
    { id: "site", label: "Site: chloroplast", x: 70, y: 260, parent: "root", color: "var(--a-yellow)" },
  ];
  const children: Record<string, Node[]> = {
    light: [
      { id: "psii", label: "Photosystem II", x: 25, y: 30, parent: "light", color: "var(--a-lime)" },
      { id: "atp", label: "ATP + NADPH", x: 25, y: 150, parent: "light", color: "var(--a-lime)" },
    ],
    calvin: [
      { id: "co2", label: "CO₂ fixation", x: 380, y: 30, parent: "calvin", color: "var(--a-cyan)" },
      { id: "glu", label: "Glucose", x: 380, y: 150, parent: "calvin", color: "var(--a-cyan)" },
    ],
    site: [
      { id: "thy", label: "Thylakoid", x: 25, y: 310, parent: "site", color: "var(--a-yellow)" },
    ],
  };
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const nodes = [...base, ...Object.keys(expanded).filter((k) => expanded[k]).flatMap((k) => children[k] ?? [])];

  const nodeById = (id: string) => nodes.find((n) => n.id === id);

  return (
    <div className="relative rounded-[28px] overflow-hidden bg-white border border-black/5 p-4 sm:p-6" style={{ boxShadow: "var(--mk-shadow-3)" }}>
      <svg viewBox="0 0 440 380" className="w-full h-auto">
        {nodes.filter((n) => n.parent).map((n) => {
          const p = nodeById(n.parent!);
          if (!p) return null;
          return <line key={`l-${n.id}`} x1={p.x} y1={p.y} x2={n.x} y2={n.y} stroke="color-mix(in oklab, var(--warm-ink) 15%, white)" strokeWidth="2" />;
        })}
        {nodes.map((n) => {
          const hasChildren = !!children[n.id];
          const isOpen = !!expanded[n.id];
          return (
            <g key={n.id} onClick={() => hasChildren && setExpanded((e) => ({ ...e, [n.id]: !e[n.id] }))} style={{ cursor: hasChildren ? "pointer" : "default" }}>
              <rect x={n.x - 60} y={n.y - 16} rx="14" ry="14" width="120" height="32" fill={n.color} opacity="0.9" />
              <text x={n.x} y={n.y + 4} textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--warm-ink)">{n.label}</text>
              {hasChildren && (
                <circle cx={n.x + 52} cy={n.y - 12} r="7" fill="white" stroke="var(--warm-ink)" strokeWidth="1.2">
                  <title>{isOpen ? "Collapse" : "Expand"}</title>
                </circle>
              )}
              {hasChildren && (
                <text x={n.x + 52} y={n.y - 9} textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--warm-ink)" style={{ pointerEvents: "none" }}>{isOpen ? "−" : "+"}</text>
              )}
            </g>
          );
        })}
      </svg>
      <div className="text-[11px] text-[color:var(--warm-ink)]/50 text-center">Click a + to expand a branch</div>
    </div>
  );
}

/* Mock — tabs (Analytics / Rank / Progress) */
function MockPreview() {
  const [tab, setTab] = useState<"analytics" | "rank" | "progress">("analytics");
  const points = "0,45 25,38 50,30 75,32 100,22 125,26 150,14 175,18 200,10";
  return (
    <DeviceFrame tint="color-mix(in oklab, var(--a-yellow) 45%, white)">
      <div className="p-6 font-body">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[11px] uppercase tracking-widest text-[color:var(--warm-ink)]/50">Mock Test 12</div>
            <div className="font-heading text-lg font-extrabold text-[color:var(--warm-ink)]">Physics · Mechanics</div>
          </div>
          <ProgressRing value={82} color="var(--a-yellow-ink)" />
        </div>

        <div className="mt-4 flex gap-1 p-1 rounded-full bg-[color:var(--warm-ink)]/[0.05] w-fit">
          {(["analytics", "rank", "progress"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className="px-3 py-1.5 rounded-full text-[11px] font-bold capitalize transition-colors"
              style={{ background: tab === t ? "var(--warm-ink)" : "transparent", color: tab === t ? "white" : "var(--warm-ink)" }}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="mt-4 min-h-[140px]">
          {tab === "analytics" && (
            <div className="animate-in fade-in duration-300">
              <div className="grid grid-cols-3 gap-3 text-center">
                {[{ k: "Attempted", v: "58/60" }, { k: "Accuracy", v: "82%" }, { k: "Time/Q", v: "48s" }].map((s) => (
                  <div key={s.k} className="rounded-2xl bg-white border border-black/5 p-3">
                    <div className="text-[10px] uppercase tracking-widest text-[color:var(--warm-ink)]/50">{s.k}</div>
                    <div className="mt-0.5 font-heading text-base font-extrabold text-[color:var(--warm-ink)]">{s.v}</div>
                  </div>
                ))}
              </div>
              <div className="mt-3 h-20 rounded-2xl bg-[color:var(--warm-ink)]/[0.03] p-3">
                <svg viewBox="0 0 200 60" className="w-full h-full" preserveAspectRatio="none">
                  <polyline points={points} stroke="var(--a-yellow-ink)" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            </div>
          )}
          {tab === "rank" && (
            <div className="animate-in fade-in duration-300 space-y-2">
              {[
                { n: "Aarav S.", r: 1, s: "94%" },
                { n: "Priya M.", r: 2, s: "91%" },
                { n: "You", r: 3, s: "82%", me: true },
                { n: "Rohan K.", r: 4, s: "79%" },
              ].map((row) => (
                <div key={row.n} className="flex items-center justify-between rounded-xl px-3 py-2 text-sm" style={{ background: row.me ? "color-mix(in oklab, var(--a-yellow) 60%, white)" : "white", border: "1px solid rgba(0,0,0,0.05)" }}>
                  <span className="flex items-center gap-3"><span className="text-[color:var(--warm-ink)]/50 tabular-nums w-4">#{row.r}</span><span className="font-semibold text-[color:var(--warm-ink)]">{row.n}</span></span>
                  <span className="font-bold tabular-nums text-[color:var(--warm-ink)]">{row.s}</span>
                </div>
              ))}
            </div>
          )}
          {tab === "progress" && (
            <div className="animate-in fade-in duration-300 space-y-3">
              {[
                { t: "Kinematics", v: 92 },
                { t: "Laws of motion", v: 78 },
                { t: "Rotational dynamics", v: 61 },
              ].map((row) => (
                <div key={row.t}>
                  <div className="flex justify-between text-[12px] text-[color:var(--warm-ink)]/80"><span>{row.t}</span><span className="tabular-nums font-bold">{row.v}%</span></div>
                  <div className="mt-1 h-2 rounded-full bg-[color:var(--warm-ink)]/[0.06] overflow-hidden">
                    <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${row.v}%`, background: "var(--a-yellow-ink)" }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DeviceFrame>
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
      />
      <text x="28" y="32" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--warm-ink)">{value}%</text>
    </svg>
  );
}

/* Raman — pick a prompt chip, watch reply stream in */
function RamanPreview() {
  const prompts = [
    { q: "Explain Newton's 2nd law simply.", a: "Force = how hard you push × how much stuff you're pushing. Push a football and a fridge with the same force — the football flies, the fridge barely moves." },
    { q: "Give me an example of osmosis.", a: "Sprinkle salt on a cucumber slice — water rushes out to balance the salt. That's osmosis, everyday edition." },
    { q: "Why does the sky look blue?", a: "Sunlight is made of many colours. Air scatters the blue ones the most, so that's what your eyes see when you look up." },
  ];
  const [i, setI] = useState(0);
  const [shown, setShown] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setShown("");
    const target = prompts[i].a;
    let k = 0;
    const tick = () => {
      k += 2;
      setShown(target.slice(0, k));
      if (k < target.length) timer.current = setTimeout(tick, 18);
    };
    tick();
    return () => { if (timer.current) clearTimeout(timer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);

  return (
    <DeviceFrame tint="color-mix(in oklab, var(--a-blue) 40%, white)">
      <div className="p-5 font-body">
        <div className="flex justify-end">
          <div className="rounded-2xl px-4 py-3 text-[13px] max-w-[80%] bg-[color:var(--warm-ink)] text-white">
            {prompts[i].q}
          </div>
        </div>
        <div className="mt-3 flex items-start gap-3">
          <div className="size-8 rounded-full grid place-items-center text-white text-xs font-bold shrink-0" style={{ background: "var(--a-blue)" }}>R</div>
          <div className="rounded-2xl px-4 py-3 text-[13px] leading-relaxed text-[color:var(--warm-ink)] min-h-[64px]" style={{ background: "color-mix(in oklab, var(--a-blue) 20%, white)" }}>
            {shown}
            <span className="mk-caret" style={{ color: "var(--a-blue)" }} />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {prompts.map((p, k) => (
            <button
              key={p.q}
              type="button"
              onClick={() => setI(k)}
              className="text-[11px] px-3 py-1.5 rounded-full border transition"
              style={{
                background: i === k ? "var(--a-blue)" : "white",
                color: i === k ? "white" : "var(--warm-ink)",
                borderColor: "rgba(0,0,0,0.06)",
              }}
            >
              {p.q}
            </button>
          ))}
        </div>
        <div className="mt-3 flex items-center gap-2 rounded-full border border-black/5 bg-white px-3 py-2">
          <input aria-label="Ask Raman" placeholder="Ask Raman anything…" className="flex-1 bg-transparent text-[13px] outline-none placeholder:text-[color:var(--warm-ink)]/40" />
          <button type="button" className="size-7 rounded-full grid place-items-center text-white" style={{ background: "var(--a-blue)" }}><Send className="size-3.5" /></button>
        </div>
      </div>
    </DeviceFrame>
  );
}
