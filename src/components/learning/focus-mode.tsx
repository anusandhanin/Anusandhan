/**
 * FocusMode — universal, opt-in focus surface.
 *
 * Design contract (see `docs/experience-primitives.md`):
 *   • One primitive. Every module composes it; no forks.
 *   • Toggles native browser fullscreen so the browser itself hides
 *     tabs / URL bar / OS chrome.
 *   • Also sets `document.body.dataset.focus = "on"` so app chrome
 *     (nav, sidebar, footer) may hide via a single CSS rule.
 *   • Keyboard: `F` to enter, `Esc` to exit (Esc is browser-native
 *     for fullscreen; we only listen for it as a fallback).
 *   • Respects `prefers-reduced-motion` (no animated transitions).
 *   • Accessible: `aria-pressed`, visible focus ring, labelled.
 *
 * The primitive is intentionally minimal. Per-module chrome
 * customisation (Quiz-only chrome, Mock-test palette, Raman
 * suggestions to enter Focus Mode, Deep Focus analytics) are
 * deferred to post-RC1 waves — see `docs/rc1-future-roadmap.md`.
 */
import { Maximize2, Minimize2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const BODY_ATTR = "focus";

function setBodyFocus(on: boolean) {
  if (typeof document === "undefined") return;
  if (on) document.body.dataset[BODY_ATTR] = "on";
  else delete document.body.dataset[BODY_ATTR];
}

function isFullscreen() {
  return typeof document !== "undefined" && !!document.fullscreenElement;
}

export function useFocusMode() {
  const [active, setActive] = useState(false);

  const enter = useCallback(async () => {
    try {
      if (typeof document !== "undefined" && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Fullscreen may be blocked (iframe, permissions). Fall through
      // to body-attribute focus so chrome still hides.
    }
    setBodyFocus(true);
    setActive(true);
  }, []);

  const exit = useCallback(async () => {
    try {
      if (typeof document !== "undefined" && document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch { /* ignore */ }
    setBodyFocus(false);
    setActive(false);
  }, []);

  const toggle = useCallback(() => {
    if (active || isFullscreen()) void exit();
    else void enter();
  }, [active, enter, exit]);

  // Sync when the user exits fullscreen via Esc or the OS.
  useEffect(() => {
    if (typeof document === "undefined") return;
    const onChange = () => {
      const fs = isFullscreen();
      setActive(fs);
      setBodyFocus(fs);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // `F` toggles, `Esc` exits. Ignore while typing.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing =
        !!t &&
        (t.tagName === "INPUT" ||
          t.tagName === "TEXTAREA" ||
          t.isContentEditable);
      if (typing) return;
      if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        toggle();
      } else if (e.key === "Escape" && active) {
        void exit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle, exit, active]);

  // Ensure body attribute is cleared on unmount.
  useEffect(() => () => setBodyFocus(false), []);

  return { active, enter, exit, toggle };
}

interface ButtonProps {
  active: boolean;
  onToggle: () => void;
  className?: string;
}

/**
 * FocusModeButton — the ⛶ toggle. Place it in the top-right of any
 * learning module. Icon-only with an accessible label.
 */
export function FocusModeButton({ active, onToggle, className }: ButtonProps) {
  const label = active ? "Exit Focus Mode (Esc)" : "Enter Focus Mode (F)";
  const Icon = active ? Minimize2 : Maximize2;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={cn(
        "inline-flex h-11 w-11 items-center justify-center rounded-full border bg-background text-muted-foreground transition-colors hover:border-primary hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      <Icon className="h-4 w-4" aria-hidden />
    </button>
  );
}

/**
 * FocusMode — convenience wrapper that provides both the hook state
 * and the button. Use when you don't need to re-use `active` elsewhere.
 */
export function FocusMode({ className }: { className?: string }) {
  const { active, toggle } = useFocusMode();
  return <FocusModeButton active={active} onToggle={toggle} className={className} />;
}
