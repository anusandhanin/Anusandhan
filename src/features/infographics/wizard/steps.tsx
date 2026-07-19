/**
 * Wizard step UIs.
 *
 * Every step is a pure component: reads `state`, calls `update()`.
 * Kept in one file for the shared card/chip primitives — each individual
 * step body is well under the 250-line ceiling.
 */
import { Check, Sparkles } from "lucide-react";
import type { WizardState, Subject, Audience, LearningGoal, ThemeId, PaletteId, OutputSize } from "./types";
import {
  TOPIC_EXAMPLES, SUBJECTS, AUDIENCES, GOALS, VISUAL_TYPES,
  THEMES, PALETTES, OUTPUTS,
} from "./types";
import type { VisualType } from "../types";
import type { VisualRecommendation } from "../ai/visual-intelligence";

type P = { state: WizardState; update: (p: Partial<WizardState>) => void };

// ---------- shared primitives ----------
function Chip({ active, onClick, children }: any) {
  return (
    <button onClick={onClick}
      className={`px-3.5 py-2 rounded-full text-sm font-medium transition ${
        active ? "bg-black text-white" : "bg-black/5 text-black/70 hover:bg-black/10"}`}>
      {children}
    </button>
  );
}
function Card({ active, onClick, children }: any) {
  return (
    <button onClick={onClick}
      className={`text-left rounded-2xl border p-4 transition ${
        active ? "border-black bg-white shadow-sm ring-1 ring-black"
        : "border-black/10 bg-white/60 hover:border-black/30 hover:bg-white"}`}>
      {children}
    </button>
  );
}
function Title({ eyebrow, title, sub }: { eyebrow: string; title: string; sub?: string }) {
  return (
    <div className="space-y-1.5">
      <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-black/50">{eyebrow}</div>
      <h2 className="text-2xl font-bold tracking-tight text-black">{title}</h2>
      {sub && <p className="text-sm text-black/60">{sub}</p>}
    </div>
  );
}

// ---------- 1. Topic ----------
export function TopicStep({ state, update }: P) {
  return (
    <div className="space-y-6">
      <Title eyebrow="Step 1 of 8" title="What would you like to visualize?"
        sub="A topic, chapter, concept, or exam subject — anything works." />
      <textarea
        autoFocus
        value={state.topic}
        onChange={(e) => update({ topic: e.target.value })}
        placeholder="e.g. Photosynthesis, Indian Constitution, Binary Trees…"
        rows={4}
        className="w-full rounded-2xl border border-black/10 bg-white p-4 text-base leading-relaxed focus:outline-none focus:ring-2 focus:ring-black/20 resize-none"
      />
      <div className="space-y-2">
        <div className="text-xs font-semibold text-black/50 uppercase tracking-wider">Try one of these</div>
        <div className="flex flex-wrap gap-2">
          {TOPIC_EXAMPLES.map((ex) => (
            <Chip key={ex} active={state.topic === ex} onClick={() => update({ topic: ex })}>{ex}</Chip>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------- 2. Subject ----------
export function SubjectStep({ state, update }: P) {
  return (
    <div className="space-y-6">
      <Title eyebrow="Step 2 of 8" title="Which subject is this?"
        sub="Helps Raman use the right terminology and exam patterns." />
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
        {SUBJECTS.map((s) => (
          <Card key={s.id} active={state.subject === s.id} onClick={() => update({ subject: s.id as Subject })}>
            <div className="text-2xl mb-1">{s.emoji}</div>
            <div className="font-semibold text-sm text-black">{s.id}</div>
          </Card>
        ))}
      </div>
    </div>
  );
}

// ---------- 3. Audience ----------
export function AudienceStep({ state, update }: P) {
  return (
    <div className="space-y-6">
      <Title eyebrow="Step 3 of 8" title="Who is this for?"
        sub="Sets the depth, density and tone." />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {AUDIENCES.map((a) => (
          <Card key={a.id} active={state.audience === a.id} onClick={() => update({ audience: a.id as Audience })}>
            <div className="font-semibold text-sm text-black">{a.id}</div>
            <div className="text-xs text-black/60 mt-0.5">{a.hint}</div>
          </Card>
        ))}
      </div>
    </div>
  );
}

// ---------- 4. Goal ----------
export function GoalStep({ state, update }: P) {
  return (
    <div className="space-y-6">
      <Title eyebrow="Step 4 of 8" title="What's the learning goal?"
        sub="Different goals get different layouts and emphasis." />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {GOALS.map((g) => (
          <Card key={g.id} active={state.goal === g.id} onClick={() => update({ goal: g.id as LearningGoal })}>
            <div className="font-semibold text-sm text-black">{g.id}</div>
            <div className="text-xs text-black/60 mt-0.5">{g.hint}</div>
          </Card>
        ))}
      </div>
    </div>
  );
}

// ---------- 5. Visual (with recommendation) ----------
export function VisualStep({ state, update, recommendation }: P & { recommendation: VisualRecommendation }) {
  const rec = recommendation;
  const chosen = state.visualAuto ? rec.visual : state.visual;
  return (
    <div className="space-y-6">
      <Title eyebrow="Step 5 of 8" title="Best visualization" sub="Raman picked the format that matches your topic. Override anytime." />
      <div className="rounded-2xl border border-black/10 bg-gradient-to-br from-amber-50 to-white p-5">
        <div className="flex items-start gap-3">
          <div className="size-10 rounded-xl bg-black text-white grid place-items-center shrink-0">
            <Sparkles className="size-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-widest text-black/50">Recommended · {Math.round(rec.confidence * 100)}% confidence</div>
            <div className="text-lg font-bold text-black mt-0.5">{labelFor(rec.visual)}</div>
            <p className="text-sm text-black/70 mt-1">{rec.reason}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={() => update({ visual: rec.visual, visualAuto: true })}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold ${state.visualAuto ? "bg-black text-white" : "bg-black/5 text-black hover:bg-black/10"}`}>
                {state.visualAuto ? "Using recommendation" : "Use recommendation"}
              </button>
              {rec.alternatives.slice(0, 3).map((v) => (
                <button key={v} onClick={() => update({ visual: v, visualAuto: false })}
                  className="px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-black/10 hover:border-black/30">
                  {labelFor(v)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div>
        <div className="text-xs font-semibold text-black/50 uppercase tracking-wider mb-2">All visual types</div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
          {VISUAL_TYPES.map((v) => {
            const active = chosen === v.id;
            return (
              <Card key={v.id} active={active} onClick={() => update({ visual: v.id, visualAuto: false })}>
                <div className="text-xl mb-1">{v.icon}</div>
                <div className="font-semibold text-xs text-black">{v.label}</div>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
function labelFor(v: VisualType): string {
  return VISUAL_TYPES.find((x) => x.id === v)?.label ?? v.replace(/-/g, " ");
}

// ---------- 6. Theme ----------
export function ThemeStep({ state, update }: P) {
  return (
    <div className="space-y-6">
      <Title eyebrow="Step 6 of 8" title="Pick a design theme" sub="Set the personality — from calm Apple to bold Poster." />
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {THEMES.map((t) => {
          const active = state.theme === t.id;
          return (
            <button key={t.id} onClick={() => update({ theme: t.id as ThemeId })}
              className={`text-left rounded-2xl overflow-hidden border transition ${active ? "border-black ring-2 ring-black/20" : "border-black/10 hover:border-black/30"}`}>
              <div className="h-16 flex items-end p-2 gap-1" style={{ background: t.bg }}>
                <span className="size-3 rounded-full" style={{ background: t.accent }} />
                <span className="size-3 rounded-full" style={{ background: t.ink, opacity: 0.4 }} />
              </div>
              <div className="px-3 py-2 flex items-center justify-between bg-white">
                <div className="font-semibold text-sm">{t.label}</div>
                {active && <Check className="size-4" />}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------- 7. Palette ----------
export function PaletteStep({ state, update }: P) {
  return (
    <div className="space-y-6">
      <Title eyebrow="Step 7 of 8" title="Color palette" sub="Balanced tones tuned for printing and screens." />
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {PALETTES.map((p) => {
          const active = state.palette === p.id;
          return (
            <button key={p.id} onClick={() => update({ palette: p.id as PaletteId })}
              className={`text-left rounded-2xl border p-3 transition ${active ? "border-black ring-2 ring-black/20 bg-white" : "border-black/10 bg-white/60 hover:border-black/30"}`}>
              <div className="flex gap-1.5 mb-2">
                {p.colors.map((c, i) => (
                  <span key={i} className="size-8 rounded-full ring-1 ring-black/5" style={{ background: c }} />
                ))}
              </div>
              <div className="flex items-center justify-between">
                <div className="font-semibold text-sm">{p.label}</div>
                {active && <Check className="size-4" />}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------- 8. Output ----------
export function OutputStep({ state, update }: P) {
  return (
    <div className="space-y-6">
      <Title eyebrow="Step 8 of 8" title="Output format" sub="Paper size and orientation for the final layout." />
      <div>
        <div className="text-xs font-semibold text-black/50 uppercase tracking-wider mb-2">Orientation</div>
        <div className="flex gap-2">
          {(["portrait", "landscape"] as const).map((o) => (
            <button key={o} onClick={() => update({ orientation: o })}
              className={`flex-1 rounded-xl border py-3 text-sm font-medium ${state.orientation === o ? "border-black bg-black text-white" : "border-black/10 bg-white hover:border-black/30"}`}>
              {o === "portrait" ? "Portrait" : "Landscape"}
            </button>
          ))}
        </div>
      </div>
      <div>
        <div className="text-xs font-semibold text-black/50 uppercase tracking-wider mb-2">Size</div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {OUTPUTS.map((o) => (
            <Card key={o.id} active={state.paper === o.id} onClick={() => update({ paper: o.id as OutputSize })}>
              <div className="font-semibold text-sm text-black">{o.label}</div>
              <div className="text-xs text-black/60 mt-0.5">{o.sub}</div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------- Final Summary ----------
export function SummaryStep({ state, resolvedVisual, onGenerate, busy }: P & {
  resolvedVisual: VisualType; onGenerate: () => void; busy: boolean;
}) {
  const rows: [string, string][] = [
    ["Topic", state.topic || "—"],
    ["Subject", state.subject ?? "—"],
    ["Audience", state.audience ?? "—"],
    ["Goal", state.goal ?? "—"],
    ["Visual", labelFor(resolvedVisual)],
    ["Theme", THEMES.find((t) => t.id === state.theme)?.label ?? state.theme],
    ["Palette", PALETTES.find((p) => p.id === state.palette)?.label ?? state.palette],
    ["Output", `${state.paper} · ${state.orientation}`],
  ];
  return (
    <div className="space-y-6">
      <Title eyebrow="Ready" title="Everything looks great" sub="Estimated generation time: about 10–20 seconds." />
      <div className="rounded-2xl border border-black/10 bg-white overflow-hidden">
        {rows.map(([k, v], i) => (
          <div key={k} className={`flex items-center gap-4 px-4 py-3 ${i > 0 ? "border-t border-black/5" : ""}`}>
            <div className="text-xs font-semibold uppercase tracking-wider text-black/50 w-24 shrink-0">{k}</div>
            <div className="text-sm font-medium text-black truncate">{v}</div>
          </div>
        ))}
      </div>
      <button onClick={onGenerate} disabled={busy || !state.topic}
        className="w-full rounded-2xl bg-black text-white py-4 text-base font-semibold disabled:opacity-40 hover:bg-black/85 transition">
        {busy ? "Generating…" : "Generate Infographic"}
      </button>
    </div>
  );
}
