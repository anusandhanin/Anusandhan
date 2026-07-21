import { motion, useReducedMotion } from "framer-motion";
import { BookOpen, StickyNote, Bookmark, PenLine, Highlighter, FileText } from "lucide-react";

/**
 * Notes hero board — soft warm-white canvas with floating notebook,
 * ruled paper, sticky notes, highlighter, pencil, bookmark, index card.
 * Motion-safe, 4–8s loops, emerald/lime accents only.
 */
export function NotesHeroBoard() {
  const reduce = useReducedMotion();
  const float = (dur: number, y = 8) =>
    reduce ? {} : { y: [0, -y, 0], transition: { duration: dur, repeat: Infinity, ease: "easeInOut" as const } };

  return (
    <div
      aria-hidden
      className="relative w-full aspect-square max-w-[520px] rounded-[32px] border border-emerald-100/70 bg-gradient-to-br from-emerald-50/40 via-white to-lime-50/40 overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
    >
      {/* accent glow */}
      <div className="absolute -top-10 -right-10 h-40 w-40 rounded-full bg-emerald-200/30 blur-3xl" />
      <div className="absolute -bottom-10 -left-10 h-40 w-40 rounded-full bg-lime-200/30 blur-3xl" />

      {/* main notebook */}
      <motion.div
        animate={float(6)}
        className="absolute left-[14%] top-[18%] w-[46%] rotate-[-4deg] rounded-2xl bg-white shadow-[0_20px_40px_-20px_rgba(15,23,42,0.25)] border border-slate-200/70"
      >
        <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-100">
          <div className="h-2 w-2 rounded-full bg-emerald-400" />
          <div className="h-2 w-24 rounded-full bg-slate-200" />
        </div>
        <div className="px-4 py-3 space-y-2">
          <div className="h-1.5 w-3/4 rounded-full bg-slate-200" />
          <div className="h-1.5 w-full rounded-full bg-slate-100" />
          <div className="h-1.5 w-5/6 rounded-full bg-slate-100" />
          <div className="h-1.5 w-2/3 rounded-full bg-emerald-200/70" />
          <div className="h-1.5 w-4/6 rounded-full bg-slate-100" />
        </div>
      </motion.div>

      {/* sticky note */}
      <motion.div
        animate={float(5, 10)}
        className="absolute right-[10%] top-[12%] w-[28%] rotate-[6deg] rounded-xl bg-amber-100 border border-amber-200/70 shadow-[0_16px_30px_-16px_rgba(0,0,0,0.2)] p-3"
      >
        <StickyNote className="size-4 text-amber-700" />
        <div className="mt-2 space-y-1.5">
          <div className="h-1.5 w-full rounded-full bg-amber-300/70" />
          <div className="h-1.5 w-5/6 rounded-full bg-amber-300/50" />
          <div className="h-1.5 w-2/3 rounded-full bg-amber-300/50" />
        </div>
      </motion.div>

      {/* index card */}
      <motion.div
        animate={float(7, 6)}
        className="absolute right-[6%] bottom-[16%] w-[36%] rotate-[3deg] rounded-xl bg-white border border-slate-200/70 shadow-[0_16px_30px_-16px_rgba(0,0,0,0.15)] p-3"
      >
        <div className="flex items-center gap-1.5 text-emerald-600">
          <Bookmark className="size-3.5" />
          <div className="h-1.5 w-16 rounded-full bg-emerald-200" />
        </div>
        <div className="mt-2 space-y-1.5">
          <div className="h-1.5 w-full rounded-full bg-slate-200" />
          <div className="h-1.5 w-4/5 rounded-full bg-slate-100" />
          <div className="h-1.5 w-3/5 rounded-full bg-slate-100" />
        </div>
      </motion.div>

      {/* highlighter */}
      <motion.div
        animate={reduce ? {} : { rotate: [8, 12, 8], transition: { duration: 6, repeat: Infinity, ease: "easeInOut" } }}
        className="absolute left-[8%] bottom-[14%] flex items-center gap-2 rotate-[8deg]"
      >
        <div className="h-8 w-24 rounded-lg bg-gradient-to-r from-lime-300 to-lime-400 shadow-md" />
        <Highlighter className="size-5 text-lime-700" />
      </motion.div>

      {/* pencil */}
      <motion.div
        animate={reduce ? {} : { y: [0, -4, 0], rotate: [-20, -16, -20], transition: { duration: 5, repeat: Infinity, ease: "easeInOut" } }}
        className="absolute right-[28%] bottom-[6%] rotate-[-20deg]"
      >
        <PenLine className="size-8 text-emerald-700/80" />
      </motion.div>

      {/* corner marks */}
      <div className="absolute top-4 left-4 inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-wider uppercase text-emerald-700/70">
        <BookOpen className="size-3.5" /> Library
      </div>
      <div className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-wider uppercase text-emerald-700/70">
        <FileText className="size-3.5" /> Notes
      </div>
    </div>
  );
}
