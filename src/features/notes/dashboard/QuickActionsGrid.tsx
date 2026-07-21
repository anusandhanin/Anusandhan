import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "framer-motion";
import {
  Sparkles, FileText, Presentation, FileType2, ImageIcon, Youtube, Globe, MessagesSquare,
  type LucideIcon,
} from "lucide-react";

type Action = {
  label: string;
  hint: string;
  icon: LucideIcon;
  to: string;
  search?: Record<string, string>;
  tint: string;   // background tint
  ink: string;    // icon color
  ring: string;   // hover ring
};

const ACTIONS: Action[] = [
  { label: "Generate from Topic",  hint: "Type any chapter or concept",           icon: Sparkles,      to: "/notes/workspace", search: { action: "topic" },   tint: "bg-emerald-50",  ink: "text-emerald-700",  ring: "hover:ring-emerald-200" },
  { label: "Upload PDF",           hint: "Turn textbooks into revision notes",    icon: FileText,      to: "/notes/workspace", search: { action: "pdf" },     tint: "bg-rose-50",     ink: "text-rose-700",     ring: "hover:ring-rose-200" },
  { label: "Upload PPT",           hint: "Distill lecture slides",                icon: Presentation,  to: "/notes/workspace", search: { action: "ppt" },     tint: "bg-orange-50",   ink: "text-orange-700",   ring: "hover:ring-orange-200" },
  { label: "Upload DOCX",          hint: "Import Word documents",                 icon: FileType2,     to: "/notes/workspace", search: { action: "docx" },    tint: "bg-sky-50",      ink: "text-sky-700",      ring: "hover:ring-sky-200" },
  { label: "Generate from Image",  hint: "OCR handwritten pages",                 icon: ImageIcon,     to: "/notes/workspace", search: { action: "image" },   tint: "bg-violet-50",   ink: "text-violet-700",   ring: "hover:ring-violet-200" },
  { label: "Generate from YouTube",hint: "Summarize any lecture URL",             icon: Youtube,       to: "/notes/workspace", search: { action: "youtube" }, tint: "bg-red-50",      ink: "text-red-700",      ring: "hover:ring-red-200" },
  { label: "Generate from Website",hint: "Capture an article",                    icon: Globe,         to: "/notes/workspace", search: { action: "website" }, tint: "bg-teal-50",     ink: "text-teal-700",     ring: "hover:ring-teal-200" },
  { label: "From Raman Conversation", hint: "Save a chat as revision notes",      icon: MessagesSquare,to: "/notes/workspace", search: { action: "raman" },   tint: "bg-lime-50",     ink: "text-lime-700",     ring: "hover:ring-lime-200" },
];

export function QuickActionsGrid() {
  const reduce = useReducedMotion();

  return (
    <section aria-labelledby="notes-quick-actions" className="mt-10">
      <div className="flex items-baseline justify-between mb-4">
        <h2 id="notes-quick-actions" className="font-heading text-xl font-semibold text-canvas-ink">Quick Actions</h2>
        <p className="text-sm text-canvas-ink/55">Start a new note from any source</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {ACTIONS.map((a, i) => {
          const Icon = a.icon;
          return (
            <motion.div
              key={a.label}
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: i * 0.04, ease: [0.4, 0, 0.2, 1] }}
            >
              <Link
                to={a.to}
                search={a.search as never}
                className={`group block h-full rounded-2xl bg-white border border-canvas-line/60 p-4 shadow-[0_1px_2px_rgba(0,0,0,0.02)] ring-1 ring-transparent ${a.ring} hover:shadow-[0_12px_30px_-16px_rgba(15,23,42,0.15)] transition-all duration-200`}
              >
                <div className={`inline-flex size-10 items-center justify-center rounded-xl ${a.tint} ${a.ink} transition-transform group-hover:scale-110 group-hover:-rotate-3`}>
                  <Icon className="size-5" aria-hidden />
                </div>
                <div className="mt-3 font-semibold text-canvas-ink text-[15px]">{a.label}</div>
                <div className="text-[13px] text-canvas-ink/55 mt-0.5">{a.hint}</div>
              </Link>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
