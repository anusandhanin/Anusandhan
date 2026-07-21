/**
 * SaveToNotebook — universal one-click save. Attaches the current
 * source (a Raman answer, a highlight, a wrong mock question, etc.)
 * to a Learning Object.
 *
 * MVP: writes into localStorage so any surface can call it today.
 * A future Supabase-backed implementation can swap the transport
 * without changing callers.
 */
import { useState } from "react";
import { motion } from "framer-motion";
import { BookmarkPlus, Check } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import type { RepresentationKind } from "@/lib/learning-object";

const STORE_KEY = "anusandhan.notebook.saves";

export interface SaveInput {
  /** Existing Learning Object id (usually the note id) when known. */
  objectId?: string;
  /** Title used when creating a new object. */
  title: string;
  subject?: string | null;
  chapter?: string | null;
  /** Which representation is contributing the payload. */
  from: RepresentationKind | "raman" | "reader" | "mock";
  payload: unknown;
}

interface SavedEntry extends SaveInput { id: string; savedAt: string }

export function listNotebookSaves(): SavedEntry[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(window.localStorage.getItem(STORE_KEY) || "[]");
  } catch { return []; }
}

export function saveToNotebook(input: SaveInput): SavedEntry {
  const entry: SavedEntry = {
    ...input,
    id: `sv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    savedAt: new Date().toISOString(),
  };
  if (typeof window !== "undefined") {
    try {
      const list = listNotebookSaves();
      list.unshift(entry);
      window.localStorage.setItem(STORE_KEY, JSON.stringify(list.slice(0, 200)));
    } catch { /* noop */ }
  }
  return entry;
}

type Props = {
  input: SaveInput;
  variant?: "solid" | "ghost";
  className?: string;
  label?: string;
};

export function SaveToNotebook({ input, variant = "ghost", className, label = "Save to Notebook" }: Props) {
  const [saved, setSaved] = useState(false);
  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      onClick={() => {
        if (saved) return;
        saveToNotebook(input);
        setSaved(true);
        toast.success("Saved to Notebook", { description: input.title });
        window.setTimeout(() => setSaved(false), 1800);
      }}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[12.5px] font-medium transition-colors",
        variant === "solid"
          ? "bg-canvas-ink text-white hover:bg-canvas-ink/90"
          : "border border-canvas-line/60 bg-white text-canvas-ink/80 hover:text-canvas-ink hover:border-emerald-200 hover:bg-emerald-50/40",
        className,
      )}
      aria-label={label}
    >
      {saved
        ? <><Check className="size-3.5 text-emerald-600" aria-hidden /> Saved</>
        : <><BookmarkPlus className="size-3.5" aria-hidden /> {label}</>}
    </motion.button>
  );
}
