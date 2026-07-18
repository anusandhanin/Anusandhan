/**
 * Flashcards — reactive hook layer around FlashcardStore.
 *
 * FlashcardStore is a plain class writing to localStorage. This hook
 * gives the canonical /flashcards experience a React-friendly snapshot
 * that re-renders on card create / update / archive / review, and on
 * cross-tab writes via the storage event.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FLASHCARD_EVENTS,
  FlashcardStore,
  buildReviewQueue,
  bucketize,
  reviewCard,
  type Confidence,
  type Flashcard,
} from "@/lib/flashcards";

const LOCAL_EVENT = "anusandhan:flashcards:changed";

function emitLocal(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(LOCAL_EVENT));
  }
}

/** Subscribe to any change that might affect the visible card set. */
function useStoreTick(): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const bump = () => setTick((n) => n + 1);
    window.addEventListener(LOCAL_EVENT, bump);
    window.addEventListener("storage", bump);
    // Every publishFlashcardEvent runs through a shared bus; we also
    // opportunistically listen for a few common event names dispatched
    // on window for cross-module notifications.
    for (const name of Object.values(FLASHCARD_EVENTS)) {
      window.addEventListener(name, bump);
    }
    return () => {
      window.removeEventListener(LOCAL_EVENT, bump);
      window.removeEventListener("storage", bump);
      for (const name of Object.values(FLASHCARD_EVENTS)) {
        window.removeEventListener(name, bump);
      }
    };
  }, []);
  return tick;
}

export function useFlashcards(userId: string | undefined) {
  const store = useMemo(() => (userId ? new FlashcardStore(userId) : null), [userId]);
  const tick = useStoreTick();

  const all = useMemo<Flashcard[]>(
    () => (store ? store.list() : []),
    // tick invalidates the memo on any store mutation
    [store, tick],
  );

  const buckets = useMemo(
    () => (store ? bucketize(store) : null),
    [store, tick],
  );

  const dueToday = useMemo<Flashcard[]>(
    () => (store ? buildReviewQueue(store, { include_new: true }) : []),
    [store, tick],
  );

  const rate = useCallback(
    (cardId: string, confidence: Confidence) => {
      if (!store) return null;
      const res = reviewCard({ store, card_id: cardId, confidence });
      emitLocal();
      return res;
    },
    [store],
  );

  const notify = useCallback(() => emitLocal(), []);

  return { store, all, buckets, dueToday, rate, notify };
}
