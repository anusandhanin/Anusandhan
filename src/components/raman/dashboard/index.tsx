/**
 * RamanDashboard — RC3 intelligent workspace.
 *
 * One primary mission ("Today's Focus"), one intelligent Continue CTA,
 * a period-aware Daily Brief, a chronological Learning Timeline, and
 * a Learning Health score. Everything below the fold is personalized
 * to persona (new / active / power). Every widget is isolated in an
 * error boundary so a single failure never takes down the workspace.
 *
 * Each screen answers: Where am I? What next? How am I progressing?
 */
import { lazy, useMemo } from "react";
import { Link } from "@tanstack/react-router";
import {
  Compass, Lightbulb, MessageSquare, FileText, Brain, Sparkles, Activity, History,
} from "lucide-react";
import { WidgetFrame } from "./widget-frame";
import { SmartShortcuts } from "./smart-shortcuts";
import { TodaysFocus } from "./todays-focus";
import { ContinueLearningCTA } from "./continue-learning-cta";
import { DailyBrief } from "./daily-brief";
import { useRamanContext } from "@/lib/raman-context";

// Lazy widgets — kept off the critical paint path.
const LearningTimeline = lazy(() => import("./learning-timeline").then((m) => ({ default: m.LearningTimeline })));
const RamanRemembers = lazy(() => import("./raman-remembers").then((m) => ({ default: m.RamanRemembers })));
const MentorInsight = lazy(() => import("./mentor-insight").then((m) => ({ default: m.MentorInsight })));
const ContextSuggestions = lazy(() => import("./context-suggestions").then((m) => ({ default: m.ContextSuggestions })));
const LearningHealth = lazy(() => import("./learning-health").then((m) => ({ default: m.LearningHealth })));

type Persona = "new" | "active" | "power";

function usePersona(): Persona {
  const { si } = useRamanContext();
  const streak = si?.performance?.streak?.current ?? 0;
  const active = (si?.performance?.mastery?.active_concepts ?? 0);
  if (active >= 20 || streak >= 7) return "power";
  if (active >= 3 || streak >= 1) return "active";
  return "new";
}

export function RamanDashboard() {
  const persona = usePersona();

  // Order the tail by persona. Every item still renders — persona changes
  // only what's promoted above the fold on the tail row.
  const tail = useMemo<string[]>(() => {
    const byPersona: Record<Persona, string[]> = {
      new: ["mentorInsight", "suggestions", "timeline", "remembers", "health"],
      active: ["suggestions", "remembers", "timeline", "health", "mentorInsight"],
      power: ["health", "remembers", "timeline", "mentorInsight", "suggestions"],
    };
    return byPersona[persona];
  }, [persona]);

  return (
    <div className="space-y-5">
      {/* Primary mission — single answer to "what should I do next?" */}
      <WidgetFrame label="Today's Focus" className="border-0 shadow-none p-0 bg-transparent">
        <TodaysFocus />
      </WidgetFrame>

      {/* One intelligent Continue CTA + Daily Brief */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="md:col-span-1">
          <WidgetFrame label="Continue Learning" className="border-0 shadow-none p-0 bg-transparent">
            <ContinueLearningCTA />
          </WidgetFrame>
        </div>
        <WidgetFrame label="Daily Brief" icon={Sparkles} title="Daily brief" className="md:col-span-2">
          <DailyBrief />
        </WidgetFrame>
      </div>

      {/* Personalized tail — two-column responsive grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {tail.map((key) => {
          switch (key) {
            case "timeline":
              return (
                <WidgetFrame key={key} label="Learning Timeline" icon={History} title="Learning timeline" className="md:col-span-2">
                  <LearningTimeline />
                </WidgetFrame>
              );
            case "remembers":
              return (
                <WidgetFrame key={key} label="Raman Remembers" icon={Brain} title="Raman remembers"
                  action={<Link to="/raman/memory" className="text-[11px] text-primary hover:underline">Open memory</Link>}
                >
                  <RamanRemembers />
                </WidgetFrame>
              );
            case "suggestions":
              return (
                <WidgetFrame key={key} label="Suggestions" icon={Lightbulb} title="Suggested next steps">
                  <ContextSuggestions />
                </WidgetFrame>
              );
            case "health":
              return (
                <WidgetFrame key={key} label="Learning Health" icon={Activity} title="Learning health"
                  action={<Link to="/raman/insights" className="text-[11px] text-primary hover:underline">Insights</Link>}
                >
                  <LearningHealth />
                </WidgetFrame>
              );
            case "mentorInsight":
              return (
                <WidgetFrame key={key} label="Mentor Insight" className="border-0 shadow-none p-0 bg-transparent md:col-span-2">
                  <MentorInsight />
                </WidgetFrame>
              );
            default:
              return null;
          }
        })}
      </div>

      {/* Shortcuts stay at the bottom — discoverable, not the main CTA. */}
      <WidgetFrame label="Shortcuts" icon={Compass} title="Shortcuts">
        <SmartShortcuts />
      </WidgetFrame>
    </div>
  );
}
