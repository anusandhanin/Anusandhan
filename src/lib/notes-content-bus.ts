// Lightweight pub/sub so the TOC (and other passive observers) can read the
// current note markdown without receiving it as a React prop on every
// keystroke. Publishers call `set(md)`; subscribers get notified.
type Listener = (md: string) => void;

const listeners = new Set<Listener>();
let current = "";

export const notesContentBus = {
  set(md: string) {
    if (md === current) return;
    current = md;
    listeners.forEach((l) => l(md));
  },
  get() {
    return current;
  },
  subscribe(l: Listener) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
};
