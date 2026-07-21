import { motion, useReducedMotion } from "framer-motion";
import {
  Sparkles, Layers, HelpCircle, Network, ImageIcon, PenLine,
  Languages, Lightbulb, Radar, PanelRightClose,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";

import { RamanEntry } from "@/components/raman-everywhere/raman-entry";
import { ProgressRing } from "@/features/notes/dashboard/ProgressRing";
import { RelatedRepresentations, SaveToNotebook } from "@/components/learning-object";
import { useLearningObjectFromRow, REPRESENTATIONS, type RepresentationKind } from "@/lib/learning-object";
import {
  confidencePercent, difficulty, lastReviewedLabel, masteryPercent,
  nextReviewDate, revisionStage, timeRemaining,
} from "./derive";
import type { StudyNoteRow, StudyTabId } from "./types";

type Props = {
  note: StudyNoteRow;
  onOpenTab: (tab: StudyTabId) => void;
  onClose?: () => void;
};

export function RightPanel({ note, onOpenTab, onClose }: Props) {
  const reduce = useReducedMotion();
  const mastery = masteryPercent(note);
  const conf = confidencePercent(note);
  const stage = revisionStage(note);
  const next = nextReviewDate(note);
  const diff = difficulty(note);
  const learningObject = useLearningObjectFromRow(note);

  function openRepresentation(kind: RepresentationKind) {
    const spec = REPRESENTATIONS[kind];
    if (spec.tab) onOpenTab(spec.tab as StudyTabId);
    else if (spec.route && typeof window !== "undefined") window.location.href = spec.route;
  }

  const prompts: { label: string; icon: React.ComponentType<{ className?: string }>; prompt: string }[] = [
    { label: "Explain simpler",   icon: Lightbulb,  prompt: `Explain "${note.title}" in the simplest possible words for a student.` },
    { label: "Give examples",     icon: Sparkles,   prompt: `Give 3 concrete real-world examples of "${note.title}".` },
    { label: "Translate to Hindi",icon: Languages,  prompt: `Translate the key ideas of "${note.title}" to Hindi.` },
    { label: "Create mnemonics",  icon: PenLine,    prompt: `Create 2 memorable mnemonics for "${note.title}".` },
    { label: "Find weak concepts",icon: Radar,      prompt: `Which concepts in "${note.title}" am I likely to forget? Suggest revision steps.` },
    { label: "Summarize section", icon: Sparkles,   prompt: `Summarize the most important section of "${note.title}" in 5 bullets.` },
  ];

  return (
    <motion.aside
      initial={reduce ? false : { opacity: 0, x: 8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
      aria-label="Learning companion"
      className="hidden xl:flex flex-col gap-4 sticky top-4 max-h-[calc(100dvh-4rem)] overflow-y-auto pr-1"
    >
      {/* Raman Panel */}
      <section className="rounded-2xl bg-white border border-canvas-line/60 shadow-[0_1px_2px_rgba(0,0,0,0.02)] p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="inline-grid size-8 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
              <Sparkles className="size-4" aria-hidden />
            </span>
            <div>
              <div className="text-[13px] font-semibold text-canvas-ink">Learning companion</div>
              <div className="text-[11px] text-canvas-ink/55">Raman already knows this note</div>
            </div>
          </div>
          {onClose ? (
            <button
              onClick={onClose}
              aria-label="Collapse side panel"
              className="inline-grid place-items-center size-7 rounded-lg text-canvas-ink/45 hover:text-canvas-ink hover:bg-canvas-bg transition-colors"
            >
              <PanelRightClose className="size-4" />
            </button>
          ) : null}
        </div>

        <RamanEntry
          surface="notes"
          context={{
            concept: { title: note.title, id: note.id },
            document: { title: note.title, id: note.id },
          }}
          className="w-full [&>button]:w-full [&>button]:justify-center [&>button]:bg-canvas-ink [&>button]:text-white [&>button]:border-canvas-ink [&>button]:py-2 [&>button]:text-sm"
        />

        <ul className="mt-3 grid grid-cols-1 gap-1.5">
          {prompts.map((p) => {
            const Icon = p.icon;
            return (
              <li key={p.label}>
                <Link
                  to="/ask-raman"
                  search={{ q: p.prompt } as never}
                  className="group flex items-center gap-2 rounded-lg border border-canvas-line/50 px-2.5 py-2 text-[12.5px] text-canvas-ink/75 hover:text-canvas-ink hover:border-emerald-200 hover:bg-emerald-50/30 transition-colors"
                >
                  <Icon className="size-3.5 text-emerald-600 shrink-0" aria-hidden />
                  <span className="truncate">{p.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Revision status */}
      <section className="rounded-2xl bg-white border border-canvas-line/60 shadow-[0_1px_2px_rgba(0,0,0,0.02)] p-5">
        <div className="text-[11px] font-semibold tracking-wider uppercase text-canvas-ink/55 mb-3">
          Revision status
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col items-center gap-1 rounded-xl bg-emerald-50/50 p-3">
            <ProgressRing value={mastery} size={48} stroke={5} />
            <div className="text-[11px] text-canvas-ink/60">Mastery</div>
          </div>
          <div className="flex flex-col items-center gap-1 rounded-xl bg-sky-50/50 p-3">
            <ProgressRing value={conf} size={48} stroke={5} fill="text-sky-500" track="text-sky-100" />
            <div className="text-[11px] text-canvas-ink/60">Confidence</div>
          </div>
        </div>
        <dl className="mt-3 space-y-1.5 text-[12.5px]">
          <Row k="Stage" v={stage} />
          <Row k="Last reviewed" v={lastReviewedLabel(note)} />
          <Row k="Next review" v={next.toLocaleDateString(undefined, { month: "short", day: "numeric" })} />
          <Row k="Difficulty" v={diff} />
          <Row k="Time needed" v={`${timeRemaining(note)} min`} />
        </dl>
        <button
          type="button"
          onClick={() => { onOpenTab("revision"); toast.success("Marked as reviewed"); }}
          className="mt-3 w-full rounded-lg bg-emerald-600 text-white py-2 text-sm font-semibold hover:bg-emerald-700 transition-colors"
        >
          Mark reviewed
        </button>
      </section>

      {/* Quick actions */}
      <section className="rounded-2xl bg-white border border-canvas-line/60 shadow-[0_1px_2px_rgba(0,0,0,0.02)] p-5">
        <div className="text-[11px] font-semibold tracking-wider uppercase text-canvas-ink/55 mb-3">
          Quick actions
        </div>
        <div className="grid grid-cols-2 gap-2">
          <QuickBtn icon={Layers}     label="Flashcards"  onClick={() => onOpenTab("flashcards")} tint="bg-amber-50 text-amber-700" />
          <QuickBtn icon={HelpCircle} label="Quiz"        onClick={() => onOpenTab("quiz")}       tint="bg-rose-50 text-rose-700" />
          <QuickBtn icon={Network}    label="Mind map"    onClick={() => onOpenTab("mindmap")}    tint="bg-indigo-50 text-indigo-700" />
          <QuickBtn icon={ImageIcon}  label="Infographic" onClick={() => onOpenTab("infographic")} tint="bg-teal-50 text-teal-700" />
        </div>
      </section>

      {/* Universal Learning Object — related representations + save */}
      {learningObject ? (
        <>
          <RelatedRepresentations object={learningObject} onGenerate={openRepresentation} />
          <div className="flex justify-end">
            <SaveToNotebook
              variant="ghost"
              input={{
                objectId: learningObject.id,
                title: learningObject.title,
                subject: learningObject.subject,
                chapter: learningObject.chapter,
                from: "note",
                payload: { noteId: learningObject.id },
              }}
            />
          </div>
        </>
      ) : null}
    </motion.aside>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between">
      <dt className="text-canvas-ink/55">{k}</dt>
      <dd className="font-medium text-canvas-ink">{v}</dd>
    </div>
  );
}

function QuickBtn({
  icon: Icon, label, onClick, tint,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
  tint: string;
}) {
  return (
    <button
      onClick={onClick}
      className="group flex items-center gap-2 rounded-xl border border-canvas-line/60 bg-white px-3 py-2 text-[12.5px] font-medium text-canvas-ink hover:-translate-y-0.5 hover:shadow-[0_10px_20px_-14px_rgba(15,23,42,0.2)] transition-all"
    >
      <span className={`inline-grid size-7 place-items-center rounded-lg ${tint}`}>
        <Icon className="size-3.5" aria-hidden />
      </span>
      {label}
    </button>
  );
}
