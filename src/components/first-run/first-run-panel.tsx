/**
 * First-Run — dashboard panel composer.
 *
 * Additive: composes the checklist, momentum plan, sample content and
 * milestones. Renders NOTHING when the student is past the first week
 * AND has crossed enough milestones — so it silently retires itself.
 *
 * Also owns a dismiss toggle stored in localStorage so power users can
 * hide the panel without our gating logic.
 */

import { useEffect, useState } from "react";
import { X } from "lucide-react";

import { Reveal } from "@/components/ui/reveal";
import { useFirstRunState, shouldShowFirstRun } from "@/lib/first-run";
import { FirstSuccessChecklist } from "./first-success-checklist";
import { SevenDayMomentum } from "./seven-day-momentum";
import { BeginnerMilestones } from "./beginner-milestones";
import { SampleContentStrip } from "./sample-content-strip";

const LS_DISMISS_KEY = "anusandhan.first-run.dismiss.v1";

function readDismissed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(LS_DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

function writeDismissed(value: boolean) {
  if (typeof window === "undefined") return;
  try {
    if (value) window.localStorage.setItem(LS_DISMISS_KEY, "1");
    else window.localStorage.removeItem(LS_DISMISS_KEY);
  } catch {
    /* ignore */
  }
}

/** Programmatic reopen — used from Settings > Onboarding. */
export function reopenFirstRunPanel() {
  writeDismissed(false);
}

export function FirstRunPanel() {
  const state = useFirstRunState();
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => setDismissed(readDismissed()), []);

  if (dismissed) return null;
  if (!shouldShowFirstRun(state)) return null;

  const showSamples = state.isFresh;

  return (
    <Reveal>
      <section
        aria-label="Getting started with Anusandhan"
        className="space-y-3"
      >
        <header className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xs uppercase tracking-widest font-semibold text-muted-foreground">
              Getting started
            </h2>
            <p className="text-sm font-heading font-bold">
              Your first week with Anusandhan
            </p>
          </div>
          <button
            type="button"
            aria-label="Hide getting-started panel"
            onClick={() => {
              writeDismissed(true);
              setDismissed(true);
            }}
            className="size-9 min-w-9 grid place-items-center rounded-full text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-4" aria-hidden />
          </button>
        </header>

        <FirstSuccessChecklist state={state} />
        <SevenDayMomentum state={state} />
        {showSamples && <SampleContentStrip />}
        <BeginnerMilestones state={state} />
      </section>
    </Reveal>
  );
}
