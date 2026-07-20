/**
 * Living Knowledge Graph Hero — the "opening a living brain" surface for
 * Mind Maps. Pure SVG so it never touches the real React Flow editor.
 *
 * - Nodes fade + scale in staggered on mount
 * - Edges draw via DrawPath
 * - Mastery halos Pulse on tier
 * - Camera drifts slowly through the graph
 * - Selected node pulses
 * - "Generate mind map" input floats in the top-center
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Wand2, ArrowRight } from "lucide-react";
import { DrawPath, Pulse, Floating } from "@/components/feature-board/animations/primitives";
import { recentMaps, weakestMap } from "@/lib/mind-maps/integration/registry";

type Tier = "mastered" | "review" | "weak" | "unseen";

interface Node {
  id: string;
  x: number;
  y: number;
  label: string;
  tier: Tier;
  size?: number;
}

interface Edge {
  from: string;
  to: string;
}

const TIER_FILL: Record<Tier, string> = {
  mastered: "#10b981",
  review: "#f59e0b",
  weak: "#f97316",
  unseen: "#94a3b8",
};

const TIER_HALO: Record<Tier, string> = {
  mastered: "rgba(16,185,129,0.35)",
  review: "rgba(245,158,11,0.35)",
  weak: "rgba(249,115,22,0.4)",
  unseen: "rgba(148,163,184,0.25)",
};

// Curated demo graph — used when the user has no maps yet. Coordinates
// live in a 900x420 viewBox.
const DEMO_NODES: Node[] = [
  { id: "root", x: 450, y: 210, label: "Environmental Chem", tier: "review", size: 34 },
  { id: "a1", x: 220, y: 110, label: "Acid Rain", tier: "weak", size: 26 },
  { id: "a2", x: 210, y: 300, label: "Greenhouse Effect", tier: "review", size: 24 },
  { id: "a3", x: 680, y: 100, label: "Ozone Layer", tier: "mastered", size: 26 },
  { id: "a4", x: 720, y: 320, label: "Water Pollution", tier: "review", size: 24 },
  { id: "b1", x: 90, y: 60, label: "SOx / NOx", tier: "weak", size: 18 },
  { id: "b2", x: 90, y: 200, label: "pH scale", tier: "unseen", size: 18 },
  { id: "b3", x: 100, y: 360, label: "CO₂ cycle", tier: "review", size: 18 },
  { id: "b4", x: 820, y: 40, label: "CFCs", tier: "mastered", size: 18 },
  { id: "b5", x: 830, y: 180, label: "UV blocking", tier: "mastered", size: 18 },
  { id: "b6", x: 830, y: 380, label: "BOD / COD", tier: "unseen", size: 18 },
];

const DEMO_EDGES: Edge[] = [
  { from: "root", to: "a1" },
  { from: "root", to: "a2" },
  { from: "root", to: "a3" },
  { from: "root", to: "a4" },
  { from: "a1", to: "b1" },
  { from: "a1", to: "b2" },
  { from: "a2", to: "b3" },
  { from: "a3", to: "b4" },
  { from: "a3", to: "b5" },
  { from: "a4", to: "b6" },
];

function edgePath(a: Node, b: Node): string {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const nx = -dy * 0.15;
  const ny = dx * 0.15;
  return `M ${a.x} ${a.y} Q ${mx + nx} ${my + ny} ${b.x} ${b.y}`;
}

export interface LivingGraphHeroProps {
  onGenerate: (topic: string) => void;
  onOpenLibrary?: () => void;
}

export function LivingGraphHero({ onGenerate, onOpenLibrary }: LivingGraphHeroProps) {
  const reduce = useReducedMotion();
  const [topic, setTopic] = useState("");
  const [pulseId, setPulseId] = useState<string>("a1");

  // If user has real maps, prefer weakest map's title as the pulsed centerpiece hint.
  const contextHint = useMemo(() => {
    const weak = weakestMap();
    if (weak) return { kind: "weak" as const, title: weak.title };
    const recent = recentMaps(1)[0];
    if (recent) return { kind: "recent" as const, title: recent.title };
    return null;
  }, []);

  const svgRef = useRef<SVGSVGElement | null>(null);

  // Slow camera drift by nudging viewBox origin around 0,0 in a lemniscate.
  useEffect(() => {
    if (reduce) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = (now - start) / 1000;
      const dx = Math.sin(t / 6) * 18;
      const dy = Math.cos(t / 8) * 10;
      const el = svgRef.current;
      if (el) el.setAttribute("viewBox", `${-dx} ${-dy} 900 420`);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduce]);

  // Rotate which node pulses so the graph feels alive.
  useEffect(() => {
    if (reduce) return;
    const candidates = DEMO_NODES.filter((n) => n.id !== "root").map((n) => n.id);
    let i = 0;
    const iv = setInterval(() => {
      i = (i + 1) % candidates.length;
      setPulseId(candidates[i]);
    }, 2600);
    return () => clearInterval(iv);
  }, [reduce]);

  const nodeMap = useMemo(() => {
    const m = new Map<string, Node>();
    DEMO_NODES.forEach((n) => m.set(n.id, n));
    return m;
  }, []);

  function submit(e?: React.FormEvent) {
    e?.preventDefault();
    const t = topic.trim();
    if (!t) return;
    onGenerate(t);
  }

  return (
    <div className="relative h-full min-h-[420px] w-full">
      <svg
        ref={svgRef}
        viewBox="0 0 900 420"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
        role="img"
        aria-label="Animated knowledge graph preview"
      >
        {/* subtle dot grid */}
        <defs>
          <pattern id="mm-hero-dots" width="24" height="24" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="1" fill="rgba(15,23,42,0.06)" />
          </pattern>
          <radialGradient id="mm-hero-wash" cx="50%" cy="50%" r="60%">
            <stop offset="0%" stopColor="rgba(56,189,248,0.10)" />
            <stop offset="100%" stopColor="rgba(56,189,248,0)" />
          </radialGradient>
        </defs>
        <rect width="900" height="420" fill="url(#mm-hero-dots)" />
        <rect width="900" height="420" fill="url(#mm-hero-wash)" />

        {/* Edges drawn via DrawPath */}
        <g>
          {DEMO_EDGES.map((e, i) => {
            const a = nodeMap.get(e.from);
            const b = nodeMap.get(e.to);
            if (!a || !b) return null;
            return (
              <DrawPath
                key={`${e.from}-${e.to}`}
                d={edgePath(a, b)}
                stroke="rgba(37,99,235,0.55)"
                strokeWidth={1.6}
                duration={7 + (i % 3)}
                delay={i * 0.18}
              />
            );
          })}
        </g>

        {/* Nodes */}
        <g>
          {DEMO_NODES.map((n, i) => {
            const isRoot = n.id === "root";
            const isPulse = n.id === pulseId;
            const r = n.size ?? 22;
            return (
              <motion.g
                key={n.id}
                initial={reduce ? false : { opacity: 0, scale: 0.4 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{
                  duration: 0.7,
                  delay: reduce ? 0 : 0.15 + i * 0.09,
                  ease: [0.4, 0, 0.2, 1],
                }}
                style={{ transformOrigin: `${n.x}px ${n.y}px` }}
              >
                {isPulse && !reduce ? (
                  <motion.circle
                    cx={n.x}
                    cy={n.y}
                    r={r + 6}
                    fill="none"
                    stroke={TIER_FILL[n.tier]}
                    strokeWidth={2}
                    initial={{ opacity: 0.6, scale: 1 }}
                    animate={{ opacity: [0.6, 0, 0.6], scale: [1, 1.6, 1] }}
                    transition={{ duration: 2.4, repeat: Infinity, ease: "easeOut" }}
                    style={{ transformOrigin: `${n.x}px ${n.y}px` }}
                  />
                ) : null}
                {/* halo */}
                <circle cx={n.x} cy={n.y} r={r + 4} fill={TIER_HALO[n.tier]} />
                <circle
                  cx={n.x}
                  cy={n.y}
                  r={r}
                  fill={isRoot ? "#0f172a" : "#ffffff"}
                  stroke={TIER_FILL[n.tier]}
                  strokeWidth={isRoot ? 3 : 2}
                />
                <text
                  x={n.x}
                  y={n.y + r + 14}
                  textAnchor="middle"
                  className="fill-foreground"
                  style={{
                    fontSize: isRoot ? 13 : 11,
                    fontWeight: isRoot ? 600 : 500,
                    fill: "hsl(var(--foreground))",
                    pointerEvents: "none",
                  }}
                >
                  {n.label}
                </text>
              </motion.g>
            );
          })}
        </g>
      </svg>

      {/* Floating "Generate" prompt anchored top center */}
      <div className="pointer-events-none absolute inset-x-0 top-4 flex justify-center px-4">
        <Floating amplitude={3} duration={7} className="pointer-events-auto w-full max-w-xl">
          <form
            onSubmit={submit}
            className="flex items-center gap-2 rounded-full border border-border/70 bg-background/90 p-1.5 pl-4 shadow-lg backdrop-blur"
          >
            <Wand2 className="h-4 w-4 shrink-0 text-primary" />
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={
                contextHint
                  ? `Generate a mind map — try "${contextHint.title}"`
                  : "Generate a mind map on any topic…"
              }
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              aria-label="Mind map topic"
            />
            <button
              type="submit"
              disabled={!topic.trim()}
              className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Generate
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </form>
        </Floating>
      </div>

      {/* Optional secondary CTA bottom-right */}
      {onOpenLibrary ? (
        <div className="pointer-events-none absolute bottom-3 right-3">
          <Pulse duration={5}>
            <button
              type="button"
              onClick={onOpenLibrary}
              className="pointer-events-auto rounded-full border border-border/70 bg-background/85 px-3 py-1.5 text-xs font-medium shadow-sm backdrop-blur hover:bg-background"
            >
              Browse all maps →
            </button>
          </Pulse>
        </div>
      ) : null}
    </div>
  );
}
