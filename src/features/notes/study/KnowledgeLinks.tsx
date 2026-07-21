import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, FileText, HelpCircle, ImageIcon, Layers, Network } from "lucide-react";

import { useRelatedNotes } from "./use-note";
import { subjectAccent } from "./derive";
import type { StudyNoteRow } from "./types";

export function KnowledgeLinks({ note }: { note: StudyNoteRow }) {
  const reduce = useReducedMotion();
  const { data: related = [], isLoading } = useRelatedNotes(note.subject, note.id);

  const artifactLinks: {
    kind: "flashcards" | "quiz" | "mindmap" | "infographic";
    label: string;
    to: string;
    icon: React.ComponentType<{ className?: string }>;
    tint: string;
  }[] = [
    { kind: "flashcards",  label: "Flashcards from this note",  to: "/flashcards", icon: Layers,     tint: "bg-amber-50 text-amber-700" },
    { kind: "quiz",        label: "Quiz on this note",          to: "/quizzes",       icon: HelpCircle, tint: "bg-rose-50 text-rose-700" },
    { kind: "mindmap",     label: "Mind map of this note",      to: "/mind-maps",  icon: Network,    tint: "bg-indigo-50 text-indigo-700" },
    { kind: "infographic", label: "Infographic of this note",   to: "/infographics", icon: ImageIcon, tint: "bg-teal-50 text-teal-700" },
  ];

  return (
    <section aria-labelledby="knowledge-links" className="space-y-6">
      <div>
        <h3 id="knowledge-links" className="font-heading text-lg font-semibold text-canvas-ink mb-3">
          Related notes
        </h3>
        {isLoading ? (
          <div className="text-[13px] text-canvas-ink/45">Loading…</div>
        ) : related.length === 0 ? (
          <div className="rounded-xl border border-dashed border-canvas-line/70 p-4 text-[13px] text-canvas-ink/50">
            No related notes yet — generate more on this subject and they'll show up here.
          </div>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {related.slice(0, 4).map((n, i) => {
              const accent = subjectAccent(n.subject);
              return (
                <motion.div
                  key={n.id}
                  initial={reduce ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: i * 0.03 }}
                >
                  <Link
                    to="/notes/$noteId"
                    params={{ noteId: n.id }}
                    className="group flex items-start gap-3 rounded-xl bg-white border border-canvas-line/60 p-3 hover:-translate-y-0.5 hover:shadow-[0_12px_30px_-16px_rgba(15,23,42,0.18)] hover:border-emerald-200 transition-all"
                  >
                    <span className={`inline-grid size-8 place-items-center rounded-lg ${accent.bg} ${accent.ink} shrink-0`}>
                      <FileText className="size-4" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-canvas-ink text-[13.5px] truncate">{n.title}</div>
                      <div className="text-[12px] text-canvas-ink/50 truncate">{n.subject || "General"}</div>
                    </div>
                    <ArrowRight className="size-3.5 text-canvas-ink/30 group-hover:text-emerald-700 shrink-0" aria-hidden />
                  </Link>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      <div>
        <h3 className="font-heading text-lg font-semibold text-canvas-ink mb-3">Related artifacts</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {artifactLinks.map((a) => {
            const Icon = a.icon;
            return (
              <Link
                key={a.kind}
                to={a.to}
                search={{ source: "note", noteId: note.id } as never}
                className="group flex items-center gap-3 rounded-xl bg-white border border-canvas-line/60 p-3 hover:-translate-y-0.5 hover:shadow-[0_12px_30px_-16px_rgba(15,23,42,0.18)] hover:border-emerald-200 transition-all"
              >
                <span className={`inline-grid size-8 place-items-center rounded-lg ${a.tint}`}>
                  <Icon className="size-4" aria-hidden />
                </span>
                <span className="text-[13.5px] font-medium text-canvas-ink flex-1">{a.label}</span>
                <ArrowRight className="size-3.5 text-canvas-ink/30 group-hover:text-emerald-700" aria-hidden />
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
