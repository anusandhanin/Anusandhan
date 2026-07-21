import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight, Languages, Lightbulb, PenLine, Radar, Sparkles,
} from "lucide-react";

import { RamanEntry } from "@/components/raman-everywhere/raman-entry";
import type { StudyNoteRow } from "../types";

export default function AskRamanTab({ note }: { note: StudyNoteRow }) {
  const reduce = useReducedMotion();
  const prompts = [
    { label: "Explain this note like I'm 12", icon: Lightbulb, q: `Explain "${note.title}" like I'm 12 years old.` },
    { label: "Give real-world examples",       icon: Sparkles,  q: `Give 5 real-world examples of "${note.title}".` },
    { label: "Create mnemonics",               icon: PenLine,   q: `Create 3 memorable mnemonics for "${note.title}".` },
    { label: "Translate key ideas to Hindi",   icon: Languages, q: `Translate the key ideas of "${note.title}" to Hindi.` },
    { label: "Find weak concepts",             icon: Radar,     q: `Which concepts in "${note.title}" am I most likely to forget?` },
    { label: "Generate exam question",         icon: Sparkles,  q: `Generate one high-quality exam question with a model answer for "${note.title}".` },
  ];

  return (
    <div className="space-y-6">
      <motion.section
        initial={reduce ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-2xl border border-canvas-line/60 bg-gradient-to-br from-emerald-100 via-white to-lime-50 p-6 md:p-8"
      >
        <div className="pointer-events-none absolute inset-0 opacity-40" aria-hidden>
          <div className="absolute -top-6 -right-4 size-32 rounded-3xl rotate-6 bg-white/60 shadow-sm" />
        </div>
        <div className="relative">
          <div className="inline-grid size-11 place-items-center rounded-xl bg-white/80 text-emerald-700 ring-1 ring-white/60">
            <Sparkles className="size-5" aria-hidden />
          </div>
          <h2 className="mt-4 font-heading text-2xl font-semibold text-canvas-ink">
            Ask Raman about this note
          </h2>
          <p className="mt-2 text-[14.5px] text-canvas-ink/70 max-w-prose">
            Raman has already read every word of "{note.title}". Ask anything — explanations, comparisons, worked examples, or a full conversation.
          </p>
          <div className="mt-4">
            <RamanEntry
              surface="notes"
              context={{
                concept: { title: note.title, id: note.id },
                document: { title: note.title, id: note.id, kind: "note" },
              }}
              label="Open a Raman conversation"
              className="[&>button]:bg-canvas-ink [&>button]:text-white [&>button]:border-canvas-ink [&>button]:px-4 [&>button]:py-2 [&>button]:text-sm"
            />
          </div>
        </div>
      </motion.section>

      <section className="rounded-2xl bg-white border border-canvas-line/60 shadow-[0_1px_2px_rgba(0,0,0,0.02)] p-6">
        <div className="text-[11px] font-semibold tracking-wider uppercase text-canvas-ink/55 mb-3">
          Suggested prompts
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {prompts.map((p) => {
            const Icon = p.icon;
            return (
              <Link
                key={p.label}
                to="/ask-raman"
                search={{ q: p.q, noteId: note.id } as never}
                className="group flex items-center gap-3 rounded-xl border border-canvas-line/60 p-3 hover:-translate-y-0.5 hover:border-emerald-200 hover:bg-emerald-50/30 transition-all"
              >
                <span className="inline-grid size-9 place-items-center rounded-lg bg-emerald-50 text-emerald-700">
                  <Icon className="size-4" aria-hidden />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-[13.5px] font-medium text-canvas-ink">{p.label}</div>
                  <div className="text-[12px] text-canvas-ink/55 truncate">{p.q}</div>
                </div>
                <ArrowRight className="size-3.5 text-canvas-ink/30 group-hover:text-emerald-700" aria-hidden />
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
