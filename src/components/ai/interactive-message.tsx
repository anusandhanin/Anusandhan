// Phase 22–23 — InteractiveMessage
// Wraps a Raman assistant reply and renders detected questions as tappable
// UI, then shows post-answer / post-lesson action chips. Falls back to
// plain markdown for prose. Zero prompt / backend changes.
import { useMemo, useState, useRef, useId, useEffect, useSyncExternalStore, type ComponentType } from "react";
import {
  Check, X as XIcon, HelpCircle, Sparkles, BookOpen, FileText, Layers, Target,
  Brain, ArrowUpRight, ArrowDownRight, Eye, Palette, ArrowUp, ArrowDown, Zap,
  Lightbulb, GraduationCap, Route as RouteIcon, Flag, ExternalLink,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { MarkdownView } from "./markdown-view";
import {
  MermaidView, FormulaCard, DefinitionCard, TimelineCard, StepsCard, MemoryCard,
  ImagePlaceholderCard, DisclosureCard,
} from "./raman-cards";
import {
  parseRamanContent, hasInteractiveContent, isAnswerCorrect,
  type InteractiveSegment,
} from "@/lib/raman-interactive";
import { sessionBehavior, readExamHint, type LearnerStyle } from "@/lib/session-behavior";
import { useLearningContext } from "@/lib/learning-continuity";
import { useRamanBus } from "@/lib/raman-bus";


type Renderer = ComponentType<{ text: string; className?: string }>;

type Props = {
  id: string;
  text: string;
  onAction?: (prompt: string) => void;
  MarkdownComponent?: Renderer;
  streaming?: boolean;
};

export function InteractiveMessage({
  id,
  text,
  onAction,
  MarkdownComponent = MarkdownView,
  streaming = false,
}: Props) {
  const segments = useMemo(
    () => (streaming ? [{ type: "markdown" as const, text }] : parseRamanContent(text)),
    [text, streaming],
  );
  const [answers, setAnswers] = useState<Record<number, string | string[]>>({});
  const [correctness, setCorrectness] = useState<Record<number, boolean>>({});
  const shownAt = useRef<number>(Date.now());
  const firstAnsweredAt = useRef<number | null>(null);

  const dispatch = (prompt: string, label?: string) => {
    sessionBehavior.observeAction(prompt);
    if (onAction) return onAction(prompt);
    // Lazy-import so this file stays SSR-safe; bus dispatch handles the
    // window guard and emits a synchronized busy state.
    void import("@/lib/raman-bus").then((m) => m.dispatchRamanAction(prompt, { label, source: "interactive-message" }));
  };


  const answer = (idx: number, seg: InteractiveSegment, value: string | string[], display: string) => {
    if (answers[idx] != null) return;
    setAnswers((a) => ({ ...a, [idx]: value }));
    const now = Date.now();
    if (firstAnsweredAt.current == null) firstAnsweredAt.current = now;
    const ok = isAnswerCorrect(seg, value);
    if (ok != null) setCorrectness((c) => ({ ...c, [idx]: ok }));
    sessionBehavior.observeAnswer(now - shownAt.current, ok);
    const hasKey = "answer" in seg && (seg as { answer?: unknown }).answer != null;
    if (!hasKey) dispatch(`My answer: ${display}`);
  };

  const interactive = hasInteractiveContent(segments);
  const answeredIdxs = Object.keys(answers);
  const anyAnswered = answeredIdxs.length > 0;
  const anyCorrect = Object.values(correctness).some(Boolean);
  const anyWrong = Object.values(correctness).some((v) => v === false);
  const elapsedMs = firstAnsweredAt.current ? firstAnsweredAt.current - shownAt.current : 0;
  const quick = elapsedMs > 0 && elapsedMs < 8000;
  const subject = useMemo(() => detectSubject(text), [text]);
  const style = useSyncExternalStore(
    sessionBehavior.subscribe,
    sessionBehavior.classify,
    () => "balanced" as LearnerStyle,
  );
  const exam = useMemo(() => readExamHint(), []);
  const answeredCount = useSyncExternalStore(
    sessionBehavior.subscribe,
    () => sessionBehavior.snapshot().answered,
    () => 0,
  );


  return (
    <div className="space-y-3">
      {segments.map((seg, i) => (
        <SegmentView
          key={`${id}-${i}`}
          seg={seg}
          answered={answers[i]}
          onAnswer={(v, d) => answer(i, seg, v, d)}
          onAction={dispatch}
          MarkdownComponent={MarkdownComponent}
        />
      ))}
      {!streaming && (
        <ActionChips
          onAction={dispatch}
          hasQuestions={interactive}
          answered={anyAnswered}
          anyCorrect={anyCorrect}
          anyWrong={anyWrong}
          quick={quick}
          subject={subject}
          style={style}
          exam={exam}
          sessionAnswered={answeredCount}
        />
      )}
    </div>
  );
}



function SegmentView({
  seg, answered, onAnswer, onAction, MarkdownComponent,
}: {
  seg: InteractiveSegment;
  answered: string | string[] | undefined;
  onAnswer: (value: string | string[], display: string) => void;
  onAction: (prompt: string) => void;
  MarkdownComponent: Renderer;
}) {
  if (seg.type === "markdown") return <MarkdownComponent text={seg.text} />;

  const feedback = answered != null ? isAnswerCorrect(seg, answered) : null;
  const explanation =
    "explanation" in seg ? (seg as { explanation?: string }).explanation : undefined;

  const withFeedback = (children: React.ReactNode) => (
    <div className="space-y-2">
      {children}
      {answered == null && <HintRow onAction={onAction} />}
      {feedback != null && (
        <Feedback correct={feedback} explanation={explanation} onAction={onAction} />
      )}
    </div>
  );


  if (seg.type === "mcq") {
    return withFeedback(
      <QuestionCard prompt={seg.prompt}>
        {seg.multi ? (
          <MultiSelect options={seg.options} answered={answered as string[] | undefined} correct={seg.answer as string[] | undefined} onSubmit={(vals) => onAnswer(vals, vals.join(", "))} />
        ) : (
          <OptionGrid options={seg.options} answered={answered as string | undefined} correct={seg.answer} onPick={(v) => onAnswer(v, v)} />
        )}
      </QuestionCard>,
    );
  }
  if (seg.type === "tf") {
    return withFeedback(
      <QuestionCard prompt={seg.prompt}>
        <BinaryPicker
          answered={answered as string | undefined}
          correct={seg.answer}
          onPick={(v) => onAnswer(v, v)}
          left={{ label: "True", icon: <Check className="size-4" /> }}
          right={{ label: "False", icon: <XIcon className="size-4" /> }}
        />
      </QuestionCard>,
    );
  }
  if (seg.type === "yesno") {
    return withFeedback(
      <QuestionCard prompt={seg.prompt}>
        <BinaryPicker
          answered={answered as string | undefined}
          correct={seg.answer}
          onPick={(v) => onAnswer(v, v)}
          left={{ label: "Yes", icon: <Check className="size-4" /> }}
          right={{ label: "No", icon: <XIcon className="size-4" /> }}
        />
      </QuestionCard>,
    );
  }
  if (seg.type === "fib") {
    return withFeedback(
      <FillBlank
        prompt={seg.prompt}
        blanks={seg.blanks}
        answered={answered as string[] | undefined}
        onSubmit={(vals) => onAnswer(vals, vals.join(" • "))}
      />,
    );
  }
  if (seg.type === "numerical") {
    return withFeedback(
      <Numerical
        prompt={seg.prompt}
        answered={answered as string | undefined}
        onSubmit={(v) => onAnswer(v, v)}
      />,
    );
  }
  if (seg.type === "order") {
    return withFeedback(
      <QuestionCard prompt={seg.prompt}>
        <Ordering
          items={seg.items}
          answered={answered as string[] | undefined}
          onSubmit={(vals) => onAnswer(vals, vals.join(" → "))}
        />
      </QuestionCard>,
    );
  }
  if (seg.type === "match") {
    return withFeedback(
      <QuestionCard prompt={seg.prompt}>
        <Matching
          left={seg.left}
          right={seg.right}
          locked={answered != null}
          onSubmit={(pairs) => {
            const display = Object.entries(pairs).map(([l, r]) => `${l} ↔ ${r}`).join(", ");
            onAnswer(Object.values(pairs), display);
          }}
        />
      </QuestionCard>,
    );
  }
  if (seg.type === "ar") {
    const opts = [
      "A — Both A and R are true, and R correctly explains A",
      "B — Both A and R are true, but R does not explain A",
      "C — A is true, R is false",
      "D — A is false, R is true",
      "E — Both A and R are false",
    ];
    return withFeedback(
      <div className="rounded-2xl border border-border bg-background/60 p-4 space-y-3">
        <div className="space-y-2 text-sm">
          <p><span className="font-semibold text-sky-600">Assertion:</span> {seg.assertion}</p>
          <p><span className="font-semibold text-sky-600">Reason:</span> {seg.reason}</p>
        </div>
        <OptionGrid
          options={opts}
          answered={answered as string | undefined}
          correct={seg.answer ? opts.find((o) => o.startsWith(String(seg.answer))) : undefined}
          onPick={(v) => onAnswer(v, v)}
        />
      </div>,
    );
  }
  if (seg.type === "mermaid") return <MermaidView code={seg.code} />;
  if (seg.type === "formula") return <FormulaCard latex={seg.latex} label={seg.label} onAction={onAction} />;
  if (seg.type === "definition") return <DefinitionCard term={seg.term} body={seg.body} />;
  if (seg.type === "timeline") return <TimelineCard title={seg.title} items={seg.items} />;
  if (seg.type === "steps") return <StepsCard title={seg.title} items={seg.items} />;
  if (seg.type === "memory") return <MemoryCard text={seg.text} />;
  if (seg.type === "image_ref") return <ImagePlaceholderCard subject={seg.subject} onAction={onAction} />;
  if (seg.type === "disclosure") return <DisclosureCard label={seg.label} body={seg.body} />;
  return null;
}

function Feedback({
  correct, explanation, onAction,
}: { correct: boolean; explanation?: string; onAction: (p: string) => void }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={
        "rounded-xl border p-3 text-sm animate-in fade-in duration-150 motion-reduce:animate-none " +
        (correct
          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
          : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300")
      }
    >
      <div className="flex items-center gap-2 font-semibold">
        {correct ? <Check className="size-4" /> : <XIcon className="size-4" />}
        {correct ? "Correct" : "Not quite"}
      </div>
      {explanation && (
        <p className="mt-1.5 text-[13px] leading-relaxed text-foreground/80">{explanation}</p>
      )}
      <div className="mt-2 flex flex-wrap gap-1.5">
        <MiniChip onClick={() => onAction("Why is that the correct answer? Explain simply.")}>Why?</MiniChip>
        {!correct && (
          <>
            <MiniChip onClick={() => onAction("Diagnose the most likely misconception behind my wrong answer (formula, sign, units, calculation, concept, misread, or missing prerequisite) and explain in 2–3 lines.")}>What did I misunderstand?</MiniChip>
            <MiniChip onClick={() => onAction("Check my working for sign errors and unit mistakes; point out exactly where things went wrong.")}>Sign / unit check</MiniChip>
            <MiniChip onClick={() => onAction("Re-read the question with me and highlight the key words I may have missed.")}>Re-read the question</MiniChip>
            <MiniChip onClick={() => onAction("Teach me the missing prerequisite concept behind this question in 4 short lines.")}>Prerequisite</MiniChip>
          </>
        )}
        <MiniChip onClick={() => onAction("Give me a similar question at the same difficulty.")}>Similar question</MiniChip>
        <MiniChip onClick={() => onAction(correct ? "Ask me a harder question on this concept." : "Ask me an easier prerequisite question.")}>
          {correct ? "Harder" : "Easier"}
        </MiniChip>
      </div>
    </div>
  );
}

function HintRow({ onAction }: { onAction: (p: string) => void }) {
  const [level, setLevel] = useState(0);
  const reveal = () => {
    const next = level + 1;
    setLevel(next);
    if (next === 1) onAction("Give me a small nudge hint for this question — one sentence, no answer.");
    else if (next === 2) onAction("Give me a bigger hint pointing to the concept or formula I need — still don't reveal the answer.");
    else if (next === 3) onAction("Show me a worked mini-example that uses the same idea, without giving away this question's answer.");
    else onAction("Okay, reveal the answer with a step-by-step solution.");
  };
  const label = level === 0 ? "Hint" : level === 1 ? "Bigger hint" : level === 2 ? "Worked example" : level === 3 ? "Reveal answer" : "Answered";
  if (level >= 4) return null;
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={reveal}
        className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/40 bg-sky-500/5 px-3 py-1 text-[12px] font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-500/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Lightbulb className="size-3.5" /> {label}
        {level > 0 && <span className="ml-1 tabular-nums text-[10px] opacity-70">{level}/3</span>}
      </button>
    </div>
  );
}


function MiniChip({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-background/70 hover:bg-background text-foreground/80 border border-border transition duration-150 motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {children}
    </button>
  );
}


function QuestionCard({ prompt, children }: { prompt: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-background/60 p-4">
      <div className="flex items-start gap-2 mb-3">
        <HelpCircle className="size-4 mt-0.5 text-sky-500 shrink-0" aria-hidden />
        <p className="text-[15px] font-medium leading-snug">{prompt}</p>
      </div>
      {children}
    </div>
  );
}

function OptionGrid({
  options, answered, correct, onPick,
}: {
  options: string[];
  answered?: string;
  correct?: string | string[];
  onPick: (v: string) => void;
}) {
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
  const correctSet = new Set<string>(
    Array.isArray(correct) ? correct.map(norm) : correct != null ? [norm(String(correct))] : [],
  );
  return (
    <ul className="grid gap-2" role="radiogroup">
      {options.map((opt, i) => {
        const letter = String.fromCharCode(65 + i);
        const active = answered === opt;
        const locked = answered != null;
        const isCorrect = correctSet.has(norm(opt));
        const showCorrect = locked && correctSet.size > 0 && isCorrect;
        const showWrong = locked && active && correctSet.size > 0 && !isCorrect;
        const chip = showCorrect
          ? "border-emerald-500 bg-emerald-500/10"
          : showWrong
          ? "border-amber-500 bg-amber-500/10"
          : active
          ? "border-sky-500 bg-sky-500/10 text-foreground"
          : locked
          ? "border-border/60 bg-muted/30 text-muted-foreground cursor-not-allowed"
          : "border-border hover:border-sky-400/60 hover:bg-sky-500/5";
        return (
          <li key={i}>
            <button
              type="button"
              role="radio"
              aria-checked={active}
              disabled={locked}
              onClick={() => onPick(opt)}
              className={
                "w-full flex items-center gap-3 text-left px-3 py-2.5 rounded-xl border transition duration-150 motion-reduce:transition-none " +
                "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring " + chip
              }
            >
              <span
                className={
                  "size-7 shrink-0 grid place-items-center rounded-lg text-xs font-bold " +
                  (showCorrect ? "bg-emerald-500 text-white" : showWrong ? "bg-amber-500 text-white" : active ? "bg-sky-500 text-white" : "bg-muted text-muted-foreground")
                }
              >
                {letter}
              </span>
              <span className="text-sm leading-snug flex-1">{opt}</span>
              {showCorrect && <Check className="size-4 text-emerald-600" aria-hidden />}
              {showWrong && <XIcon className="size-4 text-amber-600" aria-hidden />}
              {!locked && active && <Check className="size-4 text-sky-500" aria-hidden />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}


function MultiSelect({
  options, answered, correct, onSubmit,
}: { options: string[]; answered?: string[]; correct?: string[]; onSubmit: (vals: string[]) => void }) {
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
  const correctSet = new Set((correct ?? []).map(norm));
  const [picked, setPicked] = useState<string[]>([]);
  const locked = answered != null;
  const shown = answered ?? picked;
  const toggle = (o: string) => {
    if (locked) return;
    setPicked((p) => (p.includes(o) ? p.filter((x) => x !== o) : [...p, o]));
  };
  return (
    <div className="space-y-2">
      <ul className="grid gap-2">
        {options.map((opt, i) => {
          const active = shown.includes(opt);
          const isCorrect = correctSet.has(norm(opt));
          const showCorrect = locked && correctSet.size > 0 && isCorrect;
          const showWrong = locked && active && correctSet.size > 0 && !isCorrect;
          return (
            <li key={i}>
              <button
                type="button"
                role="checkbox"
                aria-checked={active}
                disabled={locked}
                onClick={() => toggle(opt)}
                className={
                  "w-full flex items-center gap-3 text-left px-3 py-2.5 rounded-xl border transition duration-150 motion-reduce:transition-none " +
                  "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring " +
                  (showCorrect
                    ? "border-emerald-500 bg-emerald-500/10"
                    : showWrong
                    ? "border-amber-500 bg-amber-500/10"
                    : active
                    ? "border-sky-500 bg-sky-500/10"
                    : locked
                    ? "border-border/60 bg-muted/30 text-muted-foreground"
                    : "border-border hover:border-sky-400/60 hover:bg-sky-500/5")
                }
              >
                <span
                  className={
                    "size-5 shrink-0 rounded border grid place-items-center " +
                    (showCorrect ? "bg-emerald-500 border-emerald-500 text-white" : showWrong ? "bg-amber-500 border-amber-500 text-white" : active ? "bg-sky-500 border-sky-500 text-white" : "border-border")
                  }
                >
                  {(active || showCorrect) && <Check className="size-3.5" />}
                </span>
                <span className="text-sm leading-snug flex-1">{opt}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {!locked && (
        <button
          type="button"
          disabled={picked.length === 0}
          onClick={() => onSubmit(picked)}
          className="w-full py-2 rounded-xl bg-sky-500 text-white text-sm font-semibold disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Submit answers
        </button>
      )}
    </div>
  );
}

function BinaryPicker({
  answered, correct, onPick, left, right,
}: {
  answered?: string;
  correct?: string;
  onPick: (v: string) => void;
  left: { label: string; icon: React.ReactNode };
  right: { label: string; icon: React.ReactNode };
}) {
  const locked = answered != null;
  const norm = (s?: string) => (s ?? "").toLowerCase().trim();
  const btn = (o: { label: string; icon: React.ReactNode }) => {
    const active = answered === o.label;
    const isCorrect = norm(correct) === norm(o.label);
    const showCorrect = locked && correct != null && isCorrect;
    const showWrong = locked && active && correct != null && !isCorrect;
    return (
      <button
        key={o.label}
        type="button"
        disabled={locked}
        onClick={() => onPick(o.label)}
        aria-pressed={active}
        className={
          "flex-1 py-3 rounded-xl border font-semibold text-sm flex items-center justify-center gap-2 transition duration-150 motion-reduce:transition-none " +
          "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring " +
          (showCorrect
            ? "border-emerald-500 bg-emerald-500 text-white"
            : showWrong
            ? "border-amber-500 bg-amber-500 text-white"
            : active
            ? "border-sky-500 bg-sky-500 text-white"
            : locked
            ? "border-border/60 bg-muted/30 text-muted-foreground"
            : "border-border hover:border-sky-400/60 hover:bg-sky-500/5")
        }
      >
        {o.icon}
        {o.label}
      </button>
    );
  };
  return <div className="flex gap-2">{btn(left)}{btn(right)}</div>;
}

/* ---------- ordering ---------- */

function Ordering({
  items, answered, onSubmit,
}: { items: string[]; answered?: string[]; onSubmit: (vals: string[]) => void }) {
  const [order, setOrder] = useState<string[]>(items);
  const locked = answered != null;
  const shown = answered ?? order;
  const move = (i: number, dir: -1 | 1) => {
    if (locked) return;
    const j = i + dir;
    if (j < 0 || j >= order.length) return;
    setOrder((o) => {
      const n = o.slice();
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  };
  return (
    <div className="space-y-2">
      <ol className="grid gap-2">
        {shown.map((it, i) => (
          <li key={`${it}-${i}`} className="flex items-center gap-2 rounded-xl border border-border bg-background/60 px-3 py-2">
            <span className="size-6 shrink-0 grid place-items-center rounded-lg bg-muted text-xs font-bold tabular-nums">{i + 1}</span>
            <span className="text-sm flex-1 leading-snug">{it}</span>
            {!locked && (
              <div className="flex gap-1">
                <button type="button" aria-label={`Move ${it} up`} disabled={i === 0} onClick={() => move(i, -1)} className="size-7 grid place-items-center rounded-lg hover:bg-muted disabled:opacity-30 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <ArrowUp className="size-3.5" />
                </button>
                <button type="button" aria-label={`Move ${it} down`} disabled={i === shown.length - 1} onClick={() => move(i, 1)} className="size-7 grid place-items-center rounded-lg hover:bg-muted disabled:opacity-30 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <ArrowDown className="size-3.5" />
                </button>
              </div>
            )}
          </li>
        ))}
      </ol>
      {!locked && (
        <button
          type="button"
          onClick={() => onSubmit(order)}
          className="w-full py-2 rounded-xl bg-sky-500 text-white text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Submit order
        </button>
      )}
    </div>
  );
}

/* ---------- matching ---------- */

function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function Matching({
  left, right, locked, onSubmit,
}: {
  left: string[];
  right: string[];
  locked: boolean;
  onSubmit: (pairs: Record<string, string>) => void;
}) {
  const [rightShuffled] = useState(() => shuffle(right));
  const [pairs, setPairs] = useState<Record<string, string>>({});
  const [pickedLeft, setPickedLeft] = useState<string | null>(null);
  const shown = pairs;
  const usedRight = new Set(Object.values(shown));

  const pickLeft = (l: string) => {
    if (locked) return;
    setPickedLeft((prev) => (prev === l ? null : l));
  };
  const pickRight = (r: string) => {
    if (locked || !pickedLeft) return;
    setPairs((p) => {
      const next = { ...p };
      // remove any previous pairing that used this right
      for (const k of Object.keys(next)) if (next[k] === r) delete next[k];
      next[pickedLeft] = r;
      return next;
    });
    setPickedLeft(null);
  };
  const clear = (l: string) => {
    if (locked) return;
    setPairs((p) => {
      const next = { ...p };
      delete next[l];
      return next;
    });
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <ul className="space-y-2">
          {left.map((l) => {
            const paired = shown[l];
            const isPicked = pickedLeft === l;
            return (
              <li key={l}>
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => (paired ? clear(l) : pickLeft(l))}
                  aria-pressed={isPicked}
                  className={
                    "w-full text-left px-3 py-2 rounded-xl border text-sm transition duration-150 motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-ring " +
                    (isPicked
                      ? "border-sky-500 bg-sky-500/10"
                      : paired
                      ? "border-emerald-500/60 bg-emerald-500/5"
                      : "border-border hover:border-sky-400/60")
                  }
                >
                  <div className="font-medium">{l}</div>
                  {paired && <div className="text-[11px] text-emerald-600 mt-0.5">↔ {paired}</div>}
                </button>
              </li>
            );
          })}
        </ul>
        <ul className="space-y-2">
          {rightShuffled.map((r) => {
            const used = usedRight.has(r);
            return (
              <li key={r}>
                <button
                  type="button"
                  disabled={locked || used || !pickedLeft}
                  onClick={() => pickRight(r)}
                  className={
                    "w-full text-left px-3 py-2 rounded-xl border text-sm transition duration-150 motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-ring " +
                    (used
                      ? "border-border/60 bg-muted/30 text-muted-foreground"
                      : pickedLeft
                      ? "border-sky-400/60 hover:bg-sky-500/10"
                      : "border-border")
                  }
                >
                  {r}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      {!locked && (
        <button
          type="button"
          disabled={Object.keys(pairs).length !== left.length}
          onClick={() => onSubmit(pairs)}
          className="w-full py-2 rounded-xl bg-sky-500 text-white text-sm font-semibold disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Submit matches
        </button>
      )}
    </div>
  );
}


function FillBlank({
  prompt, blanks, answered, onSubmit,
}: { prompt: string; blanks: number; answered?: string[]; onSubmit: (vals: string[]) => void }) {
  const uid = useId();
  const [vals, setVals] = useState<string[]>(() => Array(blanks).fill(""));
  const locked = answered != null;
  const shown = answered ?? vals;
  // Split prompt into segments around each blank marker.
  const parts = prompt.split(/_{3,}/);
  return (
    <div className="rounded-2xl border border-border bg-background/60 p-4">
      <div className="flex items-start gap-2 mb-3">
        <HelpCircle className="size-4 mt-0.5 text-sky-500 shrink-0" aria-hidden />
        <p className="text-[15px] leading-snug flex flex-wrap items-baseline gap-1.5">
          {parts.map((p, i) => (
            <span key={i} className="contents">
              <span>{p}</span>
              {i < parts.length - 1 && (
                <input
                  id={`${uid}-${i}`}
                  aria-label={`Blank ${i + 1}`}
                  value={shown[i] ?? ""}
                  disabled={locked}
                  onChange={(e) =>
                    setVals((v) => v.map((x, j) => (j === i ? e.target.value : x)))
                  }
                  className="inline-block min-w-[80px] max-w-[180px] border-b-2 border-sky-500 bg-transparent px-1 py-0.5 text-sm focus:outline-none disabled:opacity-70"
                />
              )}
            </span>
          ))}
        </p>
      </div>
      {!locked && (
        <button
          type="button"
          disabled={shown.every((v) => !v.trim())}
          onClick={() => onSubmit(vals)}
          className="w-full py-2 rounded-xl bg-sky-500 text-white text-sm font-semibold disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Submit answer
        </button>
      )}
    </div>
  );
}

function Numerical({
  prompt, answered, onSubmit,
}: { prompt: string; answered?: string; onSubmit: (v: string) => void }) {
  const [val, setVal] = useState("");
  const locked = answered != null;
  return (
    <QuestionCard prompt={prompt}>
      <div className="flex gap-2">
        <input
          type="text"
          inputMode="decimal"
          value={answered ?? val}
          disabled={locked}
          onChange={(e) => setVal(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && val.trim()) onSubmit(val.trim());
          }}
          placeholder="Enter value (with units if needed)"
          aria-label="Numerical answer"
          className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-70"
        />
        {!locked && (
          <button
            type="button"
            disabled={!val.trim()}
            onClick={() => onSubmit(val.trim())}
            className="px-4 rounded-xl bg-sky-500 text-white text-sm font-semibold disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Submit
          </button>
        )}
      </div>
    </QuestionCard>
  );
}

/* ---------- action chips ---------- */


type Subject =
  | "formula" | "math" | "physics" | "chemistry" | "biology"
  | "programming" | "history" | "geography" | "language" | "general";

function detectSubject(text: string): Subject {
  const t = text.toLowerCase();
  if (/\$\$|\\frac|\\sum|\\int|=\s*[-+]?\d/.test(text) && /formula|equation/.test(t)) return "formula";
  if (/```(?:js|javascript|ts|typescript|python|java|cpp|c\+\+|go|rust|sql)/.test(t)) return "programming";
  if (/photosynthesis|mitochond|cell|organism|dna|rna|enzyme|neuron|blood|heart|kingdom|species/.test(t)) return "biology";
  if (/reaction|molecule|atom|bond|acid|base|electron|orbital|reagent|catalyst|mole\b/.test(t)) return "chemistry";
  if (/force|velocity|acceleration|momentum|energy|wavelength|frequency|voltage|current|circuit|magnetic|thermodynamic/.test(t)) return "physics";
  if (/theorem|integral|derivative|matrix|vector|geometry|triangle|polynomial|equation|quadratic/.test(t)) return "math";
  if (/century|dynasty|empire|war|treaty|revolution|colonial|independence/.test(t)) return "history";
  if (/latitude|longitude|climate|monsoon|plateau|river|ocean|continent/.test(t)) return "geography";
  if (/tense|grammar|vocabulary|synonym|antonym|passage|comprehension/.test(t)) return "language";
  return "general";
}

type Chip = { label: string; prompt: string; icon: React.ReactNode };

const CORE_LESSON: Chip[] = [
  { label: "I understand",       prompt: "I understand. What should I learn next?",         icon: <Check className="size-3.5" /> },
  { label: "Explain differently",prompt: "Please explain this differently.",                icon: <Eye className="size-3.5" /> },
  { label: "Visual",             prompt: "Explain this visually with a diagram or table.",  icon: <Palette className="size-3.5" /> },
  { label: "Quiz me",            prompt: "Quiz me on what we just covered.",                icon: <Target className="size-3.5" /> },
  { label: "Notes",              prompt: "Generate concise notes on this lesson.",          icon: <FileText className="size-3.5" /> },
  { label: "Flashcards",         prompt: "Create flashcards for this lesson.",              icon: <Layers className="size-3.5" /> },
];

const SUBJECT_CHIPS: Record<Subject, Chip[]> = {
  formula: [
    { label: "Derive",   prompt: "Derive the formula step-by-step.",       icon: <Sparkles className="size-3.5" /> },
    { label: "Variables",prompt: "List each variable, its meaning and SI units.", icon: <BookOpen className="size-3.5" /> },
    { label: "Practice", prompt: "Give me one practice problem using this formula.", icon: <Target className="size-3.5" /> },
  ],
  math: [
    { label: "Similar problem", prompt: "Give me a similar problem at the same level.", icon: <Sparkles className="size-3.5" /> },
    { label: "Harder",  prompt: "Give me a harder problem on this topic.", icon: <ArrowUpRight className="size-3.5" /> },
    { label: "Easier",  prompt: "Give me an easier prerequisite problem.", icon: <ArrowDownRight className="size-3.5" /> },
  ],
  physics: [
    { label: "Diagram", prompt: "Describe a labeled diagram for this concept.", icon: <Palette className="size-3.5" /> },
    { label: "Derivation", prompt: "Show the full derivation.",                  icon: <Sparkles className="size-3.5" /> },
    { label: "Numerical", prompt: "Give me a numerical problem on this.",         icon: <Target className="size-3.5" /> },
  ],
  chemistry: [
    { label: "Reaction",  prompt: "Show the reaction pathway and balanced equation.", icon: <Sparkles className="size-3.5" /> },
    { label: "Mechanism", prompt: "Explain the mechanism step-by-step.",              icon: <Brain className="size-3.5" /> },
    { label: "Practice",  prompt: "Give me a practice question on this.",             icon: <Target className="size-3.5" /> },
  ],
  biology: [
    { label: "Diagram",      prompt: "Describe a labeled diagram for this.",          icon: <Palette className="size-3.5" /> },
    { label: "Memory trick", prompt: "Give me a mnemonic to remember this.",           icon: <Brain className="size-3.5" /> },
    { label: "NEET-style Q", prompt: "Ask me one NEET-style question on this.",        icon: <Target className="size-3.5" /> },
  ],
  programming: [
    { label: "Dry run",       prompt: "Dry-run the code line-by-line with a small input.", icon: <Sparkles className="size-3.5" /> },
    { label: "Edge cases",    prompt: "List edge cases and how to handle them.",           icon: <BookOpen className="size-3.5" /> },
    { label: "Complexity",    prompt: "Analyse time and space complexity.",                icon: <Target className="size-3.5" /> },
  ],
  history: [
    { label: "Timeline", prompt: "Give me a timeline of the key events.",   icon: <Sparkles className="size-3.5" /> },
    { label: "Causes",   prompt: "List the main causes.",                    icon: <BookOpen className="size-3.5" /> },
    { label: "Effects",  prompt: "List the main consequences.",              icon: <BookOpen className="size-3.5" /> },
  ],
  geography: [
    { label: "Map view", prompt: "Describe this on a map.",                  icon: <Palette className="size-3.5" /> },
    { label: "Compare",  prompt: "Compare this with a similar region.",      icon: <Sparkles className="size-3.5" /> },
  ],
  language: [
    { label: "Example sentences", prompt: "Give me 3 example sentences.",    icon: <Sparkles className="size-3.5" /> },
    { label: "Practice",          prompt: "Give me a practice exercise.",    icon: <Target className="size-3.5" /> },
  ],
  general: [],
};

const STYLE_CHIP: Record<LearnerStyle, Chip | null> = {
  visual:   { label: "Draw it",     prompt: "Explain this with a diagram or visual first.",                    icon: <Palette className="size-3.5" /> },
  formula:  { label: "Formula view",prompt: "Give me the key formula, then derive it step-by-step.",            icon: <Sparkles className="size-3.5" /> },
  exam:     { label: "PYQ",         prompt: "Give me one previous-year exam question on this with a shortcut.", icon: <GraduationCap className="size-3.5" /> },
  concept:  { label: "Why?",        prompt: "Explain the deeper reason this concept works, in 3 short lines.",  icon: <Brain className="size-3.5" /> },
  language: { label: "Simpler",     prompt: "Explain this in the simplest English possible.",                   icon: <BookOpen className="size-3.5" /> },
  balanced: null,
};

const EXAM_CHIP: Record<string, Chip> = {
  jee:  { label: "JEE-style",  prompt: "Ask me one JEE-style question on this with a difficulty badge.",            icon: <GraduationCap className="size-3.5" /> },
  neet: { label: "NEET-style", prompt: "Ask me one NCERT-based NEET-style question on this.",                       icon: <GraduationCap className="size-3.5" /> },
  upsc: { label: "UPSC angle", prompt: "Give me the concept + application angle for this in UPSC style.",           icon: <GraduationCap className="size-3.5" /> },
  gate: { label: "GATE focus", prompt: "Emphasise the key formulas and a numerical for GATE on this topic.",        icon: <GraduationCap className="size-3.5" /> },
  ssc:  { label: "SSC shortcut", prompt: "Give me the fastest SSC-style shortcut for this.",                        icon: <GraduationCap className="size-3.5" /> },
  cat:  { label: "CAT strategy", prompt: "Show me a time-saving strategy for a CAT-style version of this.",         icon: <GraduationCap className="size-3.5" /> },
};

function reorderBySubjectStyle(chips: Chip[], style: LearnerStyle): Chip[] {
  const preferred: Record<LearnerStyle, RegExp> = {
    visual:   /diagram|visual|map/i,
    formula:  /formula|derive|variable|complexity/i,
    exam:     /pyq|neet|jee|shortcut|practice/i,
    concept:  /why|causes|effects|mechanism/i,
    language: /example|sentence|translate|simpler/i,
    balanced: /$^/,
  };
  const re = preferred[style];
  return chips.slice().sort((a, b) => Number(re.test(b.label)) - Number(re.test(a.label)));
}

function nextStepChip(anyCorrect: boolean, anyWrong: boolean, quick: boolean): Chip {
  if (anyWrong) return { label: "Simpler example",  prompt: "Give me a simpler prerequisite example, then re-ask a similar question.", icon: <ArrowDownRight className="size-3.5" /> };
  if (anyCorrect && quick) return { label: "Challenge me", prompt: "Ask me a harder question on this concept.", icon: <ArrowUpRight className="size-3.5" /> };
  if (anyCorrect) return { label: "One more like this", prompt: "Give me one more similar question at the same difficulty.", icon: <Target className="size-3.5" /> };
  return { label: "Continue", prompt: "Continue the lesson.", icon: <ArrowUpRight className="size-3.5" /> };
}

const WRAPUP_CHIP: Chip = {
  label: "Wrap up",
  prompt: "Wrap up this session with one clear recommendation for me — choose only one of: Continue, Practice, Revise, Flashcards, Mock Test, or Notes — and explain in one line why.",
  icon: <Flag className="size-3.5" />,
};

const LEARNING_PATH: { key: string; label: string; prompt: string }[] = [
  { key: "concept",   label: "Concept",   prompt: "Explain the core concept in 3–4 short lines." },
  { key: "example",   label: "Example",   prompt: "Show me one worked example step-by-step." },
  { key: "practice",  label: "Practice",  prompt: "Give me one practice question at my level." },
  { key: "challenge", label: "Challenge", prompt: "Give me one harder challenge question on this." },
  { key: "mastered",  label: "Mastered",  prompt: "Quick 3-question mastery check on this topic." },
];

function LearningPathStrip({ onAction }: { onAction: (p: string) => void }) {
  return (
    <div className="mt-2 rounded-2xl border border-border bg-background/60 p-2.5">
      <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
        <RouteIcon className="size-3.5" /> Learning path
      </div>
      <ol className="flex items-center gap-1 overflow-x-auto">
        {LEARNING_PATH.map((s, i) => (
          <li key={s.key} className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onAction(s.prompt)}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/50 px-2.5 py-1 text-[11px] font-semibold text-foreground/80 hover:bg-sky-500/10 hover:text-sky-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="tabular-nums text-muted-foreground">{i + 1}</span>
              {s.label}
            </button>
            {i < LEARNING_PATH.length - 1 && <span className="text-muted-foreground">›</span>}
          </li>
        ))}
      </ol>
    </div>
  );
}

// ── Context-aware & completion-aware chip layer ─────────────────────────

type ChipKind = "quiz" | "notes" | "flashcards" | "mindmap" | "memory" | "practice" | "summary";

const COMPLETED_META: Record<ChipKind, { label: string; open: string; to: string }> = {
  quiz:       { label: "Quiz Ready",         open: "Start Quiz",       to: "/ai/quiz-generator" },
  notes:      { label: "Notes Saved",        open: "Open Notes",       to: "/notes/workspace" },
  flashcards: { label: "Flashcards Created", open: "Study Now",        to: "/ai/smart-flashcards" },
  mindmap:    { label: "Mind Map Ready",     open: "Open Mind Map",    to: "/mind-maps" },
  memory:     { label: "Mnemonic Added",     open: "Review",           to: "/ai/smart-flashcards" },
  practice:   { label: "Practice Ready",     open: "Practice Now",     to: "/ai/quiz-generator" },
  summary:    { label: "Summary Saved",      open: "Open Notes",       to: "/notes/workspace" },
};

function resolveChipKind(chip: Chip): ChipKind | null {
  const t = (chip.label + " " + chip.prompt).toLowerCase();
  if (/\bmind ?map\b/.test(t)) return "mindmap";
  if (/\bflashcard/.test(t)) return "flashcards";
  if (/\bmnemonic|memory trick\b/.test(t)) return "memory";
  if (/\bsummari[sz]e|\bsummary\b/.test(t)) return "summary";
  if (/\bquiz\b/.test(t)) return "quiz";
  if (/\bnotes?\b/.test(t)) return "notes";
  if (/\bpractice\b/.test(t)) return "practice";
  return null;
}

function contextualizePrompt(chip: Chip, kind: ChipKind | null, topic?: string, subject?: string): string {
  if (!kind || !topic) return chip.prompt;
  const scope = subject ? `${topic} (${subject})` : topic;
  const noStray = "Use only what we just studied together. Do not introduce unrelated topics.";
  switch (kind) {
    case "quiz":
      return `Generate a 10-question quiz based only on the "${scope}" lesson we just studied. Start with 3 easy questions, then 4 medium, then 3 difficult. ${noStray}`;
    case "flashcards":
      return `Create a set of concise flashcards (Q on front, short A on back) for "${scope}" from the lesson we just studied. Focus on definitions, formulas, and must-know facts. ${noStray}`;
    case "notes":
      return `Write clean, exam-ready notes on "${scope}" from the lesson we just studied. Use short sections, bullet points, and highlight key formulas / definitions. ${noStray}`;
    case "mindmap":
      return `Create a mind map for "${scope}" from what we just studied — central node, main branches, and 2–3 sub-branches each. ${noStray}`;
    case "memory":
      return `Give me a strong memory trick / mnemonic to remember "${scope}" from the lesson we just studied, plus one line on how to use it. ${noStray}`;
    case "practice":
      return `Give me 5 practice questions on "${scope}" from the lesson we just studied, mixing conceptual and application. Provide answers after all questions. ${noStray}`;
    case "summary":
      return `Summarise "${scope}" from the lesson we just studied in a crisp, revision-friendly format: 5–7 bullets covering the key ideas and one takeaway line. ${noStray}`;
  }
}

function CompletedChip({ kind }: { kind: ChipKind }) {
  const meta = COMPLETED_META[kind];
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 pl-2.5 pr-1 py-1 text-[12px] font-semibold text-emerald-700 dark:text-emerald-300">
      <Check className="size-3.5" aria-hidden />
      {meta.label}
      <Link
        to={meta.to}
        className="ml-1 inline-flex items-center gap-1 rounded-full bg-emerald-600 text-white px-2.5 py-0.5 text-[11px] font-bold hover:bg-emerald-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {meta.open}
        <ExternalLink className="size-3" aria-hidden />
      </Link>
    </span>
  );
}

function ActionChips({
  onAction, hasQuestions, answered, anyCorrect, anyWrong, quick, subject, style, exam, sessionAnswered,
}: {
  onAction: (p: string) => void;
  hasQuestions: boolean;
  answered: boolean;
  anyCorrect: boolean;
  anyWrong: boolean;
  quick: boolean;
  subject: Subject;
  style: LearnerStyle;
  exam: string | null;
  sessionAnswered: number;
}) {
  const examKey = (exam || "").toLowerCase();
  const examChip = EXAM_CHIP[examKey];
  const styleChip = STYLE_CHIP[style];
  const subjectChips = reorderBySubjectStyle(SUBJECT_CHIPS[subject], style);

  const ctx = useLearningContext();
  const bus = useRamanBus();
  const [completed, setCompleted] = useState<Partial<Record<ChipKind, true>>>({});
  const pendingRef = useRef<ChipKind | null>(null);
  const wasBusyRef = useRef(false);

  // Watch bus busy transitions to mark the pending chip as completed.
  useEffect(() => {
    if (bus.busy) {
      wasBusyRef.current = true;
    } else if (wasBusyRef.current) {
      wasBusyRef.current = false;
      const k = pendingRef.current;
      if (k) {
        setCompleted((c) => (c[k] ? c : { ...c, [k]: true }));
        pendingRef.current = null;
      }
    }
  }, [bus.busy]);

  const chips: Chip[] = hasQuestions && answered
    ? [
        nextStepChip(anyCorrect, anyWrong, quick),
        ...(examChip ? [examChip] : []),
        ...subjectChips.slice(0, 2),
      ]
    : [
        ...(styleChip ? [styleChip] : []),
        ...CORE_LESSON,
        ...(examChip ? [examChip] : []),
        ...subjectChips,
        ...(sessionAnswered >= 2 ? [WRAPUP_CHIP] : []),
      ];

  const handleClick = (chip: Chip, kind: ChipKind | null) => {
    const prompt = contextualizePrompt(chip, kind, ctx.topic, ctx.subject);
    if (kind) pendingRef.current = kind;
    onAction(prompt);
  };

  return (
    <>
      <div className="pt-2 flex flex-wrap gap-1.5" aria-label="Continue the lesson">
        {chips.map((c) => {
          const kind = resolveChipKind(c);
          if (kind && completed[kind]) {
            return <CompletedChip key={`done-${kind}-${c.label}`} kind={kind} />;
          }
          return (
            <button
              key={c.label}
              type="button"
              onClick={() => handleClick(c, kind)}
              className="inline-flex items-center gap-1.5 min-h-11 sm:min-h-9 px-3 py-1.5 rounded-full text-[12px] font-semibold bg-muted hover:bg-sky-500/10 hover:text-sky-600 text-muted-foreground transition duration-150 motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {c.icon}
              {c.label}
            </button>
          );
        })}
      </div>
      {!hasQuestions && <LearningPathStrip onAction={onAction} />}
    </>
  );
}
