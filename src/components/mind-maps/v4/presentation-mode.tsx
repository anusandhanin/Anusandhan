/**
 * Mind Maps V4 — Presentation mode.
 *
 * Full-screen, keyboard-driven reveal of a map branch by branch. The
 * route passes an ordered list of branches; this component owns the
 * cursor, laser pointer, and focus highlight. It does not touch the
 * live canvas.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Crosshair, Pause, Play, X, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { prefersReducedMotion } from "@/lib/mind-maps/v4/a11y";

export interface PresentationBranch {
  id: string;
  title: string;
  bullets: { id: string; label: string; note?: string }[];
}

interface PresentationModeProps {
  open: boolean;
  branches: PresentationBranch[];
  onClose: () => void;
}

export function PresentationMode({ open, branches, onClose }: PresentationModeProps) {
  const [index, setIndex] = useState(0);
  const [autoplay, setAutoplay] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [laser, setLaser] = useState<{ x: number; y: number } | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const reduce = prefersReducedMotion();
  const branch = branches[index];

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight" || e.key === " ") setIndex((i) => Math.min(i + 1, branches.length - 1));
      else if (e.key === "ArrowLeft") setIndex((i) => Math.max(i - 1, 0));
      else if (e.key === "Home") setIndex(0);
      else if (e.key === "End") setIndex(branches.length - 1);
      else if (e.key === "+" || e.key === "=") setZoom((z) => Math.min(z + 0.1, 2));
      else if (e.key === "-") setZoom((z) => Math.max(z - 0.1, 0.7));
      else if (e.key === "l" || e.key === "L") setLaser((l) => (l ? null : { x: 0.5, y: 0.5 }));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, branches.length, onClose]);

  useEffect(() => {
    if (!autoplay || !open) return;
    const t = window.setInterval(() => {
      setIndex((i) => (i + 1 < branches.length ? i + 1 : (setAutoplay(false), i)));
    }, 6000);
    return () => window.clearInterval(t);
  }, [autoplay, open, branches.length]);

  const progress = useMemo(
    () => (branches.length > 0 ? ((index + 1) / branches.length) * 100 : 0),
    [index, branches.length],
  );

  const trackMouse: React.MouseEventHandler<HTMLDivElement> = (e) => {
    if (!laser || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    setLaser({ x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height });
  };

  if (!open || !branch) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Presentation mode"
      className="fixed inset-0 z-[70] bg-neutral-950 text-neutral-50"
    >
      <div
        ref={stageRef}
        className="relative h-full w-full overflow-hidden"
        onMouseMove={trackMouse}
      >
        {/* Dark backdrop with soft radial spotlight behind active branch */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(60% 55% at 50% 45%, rgba(255,255,255,0.08) 0%, rgba(0,0,0,0) 60%)",
          }}
          aria-hidden
        />

        <AnimatePresence mode="wait">
          <motion.div
            key={branch.id}
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: zoom }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
            transition={{ duration: reduce ? 0 : 0.45, ease: "easeOut" }}
            className="absolute inset-0 flex flex-col items-center justify-center px-10"
          >
            <div className="mb-8 text-xs font-medium uppercase tracking-[0.32em] text-neutral-500">
              Branch {index + 1} of {branches.length}
            </div>
            <h2 className="mb-10 max-w-4xl text-center text-5xl font-semibold leading-tight tracking-tight sm:text-6xl">
              {branch.title}
            </h2>
            <ul className="grid w-full max-w-3xl gap-3">
              {branch.bullets.map((b, i) => (
                <motion.li
                  key={b.id}
                  initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: reduce ? 0 : 0.08 * i + 0.15, duration: reduce ? 0 : 0.35 }}
                  className="rounded-xl border border-neutral-800 bg-neutral-900/60 px-5 py-3 text-lg leading-relaxed"
                >
                  <div className="font-medium text-neutral-100">{b.label}</div>
                  {b.note && <div className="mt-1 text-sm text-neutral-400">{b.note}</div>}
                </motion.li>
              ))}
            </ul>
          </motion.div>
        </AnimatePresence>

        {/* Laser pointer */}
        {laser && (
          <div
            className="pointer-events-none absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              left: `${laser.x * 100}%`,
              top: `${laser.y * 100}%`,
              background: "radial-gradient(circle, rgba(244,63,94,0.9) 0%, rgba(244,63,94,0) 70%)",
              boxShadow: "0 0 24px rgba(244,63,94,0.6)",
            }}
            aria-hidden
          />
        )}

        {/* Presenter controls */}
        <div className="pointer-events-auto absolute inset-x-0 bottom-6 flex justify-center">
          <div className="flex items-center gap-1 rounded-full border border-neutral-800 bg-neutral-900/80 px-2 py-1 backdrop-blur">
            <ControlButton label="Previous" onClick={() => setIndex((i) => Math.max(i - 1, 0))}>
              <ArrowLeft className="size-4" />
            </ControlButton>
            <ControlButton
              label={autoplay ? "Pause autoplay" : "Play autoplay"}
              onClick={() => setAutoplay((a) => !a)}
            >
              {autoplay ? <Pause className="size-4" /> : <Play className="size-4" />}
            </ControlButton>
            <ControlButton label="Next" onClick={() => setIndex((i) => Math.min(i + 1, branches.length - 1))}>
              <ArrowRight className="size-4" />
            </ControlButton>
            <span className="mx-2 h-5 w-px bg-neutral-800" aria-hidden />
            <ControlButton label="Zoom out" onClick={() => setZoom((z) => Math.max(z - 0.1, 0.7))}>
              <ZoomOut className="size-4" />
            </ControlButton>
            <ControlButton label="Zoom in" onClick={() => setZoom((z) => Math.min(z + 0.1, 2))}>
              <ZoomIn className="size-4" />
            </ControlButton>
            <ControlButton
              label={laser ? "Hide laser pointer" : "Show laser pointer"}
              onClick={() => setLaser((l) => (l ? null : { x: 0.5, y: 0.5 }))}
              tone={laser ? "active" : undefined}
            >
              <Crosshair className="size-4" />
            </ControlButton>
            <span className="mx-2 h-5 w-px bg-neutral-800" aria-hidden />
            <Button
              size="sm"
              variant="ghost"
              onClick={onClose}
              className="h-8 rounded-full px-3 text-neutral-300 hover:bg-neutral-800 hover:text-neutral-50"
            >
              <X className="mr-1 size-3.5" /> Exit
            </Button>
          </div>
        </div>

        {/* Progress bar */}
        <div className="absolute inset-x-0 top-0 h-1 bg-neutral-900">
          <motion.div
            className="h-full bg-neutral-100"
            animate={{ width: `${progress}%` }}
            transition={{ duration: reduce ? 0 : 0.3, ease: "easeOut" }}
          />
        </div>
      </div>
    </div>
  );
}

function ControlButton({
  label,
  onClick,
  tone,
  children,
}: {
  label: string;
  onClick: () => void;
  tone?: "active";
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`inline-flex size-8 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-100/60 ${
        tone === "active"
          ? "bg-neutral-100 text-neutral-900"
          : "text-neutral-300 hover:bg-neutral-800 hover:text-neutral-50"
      }`}
    >
      {children}
    </button>
  );
}
