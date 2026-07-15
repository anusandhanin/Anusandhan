/**
 * V8 — useRestoreScroll.
 *
 * Persist and restore scroll position for lists, workspaces and long
 * documents so students never lose their place when navigating away and
 * back. Uses sessionStorage; opts out cleanly when unavailable (SSR /
 * privacy modes).
 *
 * @example
 * function NotesList() {
 *   const ref = useRestoreScroll("notes.list");
 *   return <div ref={ref} className="overflow-y-auto h-full">…</div>;
 * }
 *
 * // Window-level restoration (default target = window)
 * useRestoreScroll("classroom.chapter.$id");
 */
import { useEffect, useRef, type RefObject } from "react";

const KEY_PREFIX = "asn:scroll:";

function safeSet(key: string, value: number) {
  try {
    sessionStorage.setItem(KEY_PREFIX + key, String(value));
  } catch {
    /* storage unavailable */
  }
}

function safeGet(key: string): number | null {
  try {
    const raw = sessionStorage.getItem(KEY_PREFIX + key);
    return raw == null ? null : Number.parseInt(raw, 10);
  } catch {
    return null;
  }
}

export function useRestoreScroll<T extends HTMLElement = HTMLDivElement>(
  key: string,
  options: { target?: "element" | "window"; debounceMs?: number } = {},
): RefObject<T | null> {
  const { target = "element", debounceMs = 120 } = options;
  const ref = useRef<T>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const node: HTMLElement | Window = target === "window" ? window : (ref.current as unknown as HTMLElement);
    if (!node) return;

    const saved = safeGet(key);
    if (saved != null) {
      // Wait one frame so children have laid out.
      requestAnimationFrame(() => {
        if (node instanceof Window) window.scrollTo({ top: saved, behavior: "auto" });
        else (node as HTMLElement).scrollTop = saved;
      });
    }

    let timer: number | null = null;
    const handler = () => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const top = node instanceof Window ? window.scrollY : (node as HTMLElement).scrollTop;
        safeSet(key, Math.round(top));
      }, debounceMs);
    };

    node.addEventListener("scroll", handler, { passive: true });
    return () => {
      if (timer) window.clearTimeout(timer);
      node.removeEventListener("scroll", handler);
    };
  }, [key, target, debounceMs]);

  return ref;
}

/** Clear a saved scroll position — useful when a filter resets the list. */
export function resetRestoredScroll(key: string) {
  try {
    sessionStorage.removeItem(KEY_PREFIX + key);
  } catch {
    /* noop */
  }
}
