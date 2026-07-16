/**
 * RamanDashboard — the Raman command center.
 *
 * Composed from independent widgets. Each widget is isolated inside
 * <WidgetFrame> so a failure in any single tile shows an inline error
 * with retry instead of crashing the workspace. Non-critical widgets
 * (recent chats, uploads, memory, recommendations, mentor preview)
 * are lazy-loaded to keep the initial paint under a second on warm
 * loads.
 *
 * Personalization is behavior-driven: new users see onboarding-first
 * ordering, active users see Continue Learning + Recommendations,
 * power users see Memory + Mentor preview surfaced higher.
 */
import { lazy, useMemo } from "react";
import { Link } from "@tanstack/react-router";
import {
  Compass, Lightbulb, MessageSquare, FileText, Brain, Crown, Sparkles,
} from "lucide-react";
import { WidgetFrame } from "./widget-frame";
import { SmartShortcuts } from "./smart-shortcuts";
import {
  WelcomeWidget, ContinueLearningWidget, AIBriefWidget,
} from "./widgets";
import { useRamanContext } from "@/lib/raman-context";

// Lazy widgets — off critical path.
const RecentChatsWidget = lazy(() => import("./widgets").then((m) => ({ default: m.RecentChatsWidget })));
const RecentUploadsWidget = lazy(() => import("./widgets").then((m) => ({ default: m.RecentUploadsWidget })));
const LearningMemoryWidget = lazy(() => import("./widgets").then((m) => ({ default: m.LearningMemoryWidget })));
const RecommendationsWidget = lazy(() => import("./widgets").then((m) => ({ default: m.RecommendationsWidget })));
const MentorPreviewWidget = lazy(() => import("./widgets").then((m) => ({ default: m.MentorPreviewWidget })));

type Persona = "new" | "active" | "power";

function usePersona(): Persona {
  const { si } = useRamanContext();
  const sessions = (si as any)?.performance?.total_sessions ?? 0;
  const streak = si?.performance?.streak?.current ?? 0;
  if (sessions >= 20 || streak >= 7) return "power";
  if (sessions >= 3) return "active";
  return "new";
}

export function RamanDashboard() {
  const persona = usePersona();

  const order = useMemo(() => {
    // Critical widgets first; personalization reorders the tail.
    const base = ["welcome", "continue", "brief", "shortcuts"] as const;
    const tailByPersona: Record<Persona, string[]> = {
      new: ["mentorPreview", "recommendations", "uploads", "chats", "memory"],
      active: ["recommendations", "chats", "uploads", "memory", "mentorPreview"],
      power: ["memory", "recommendations", "chats", "mentorPreview", "uploads"],
    };
    return [...base, ...tailByPersona[persona]];
  }, [persona]);

  return (
    <div className="space-y-5">
      {order.includes("welcome") && (
        <WidgetFrame label="Welcome" className="border-0 shadow-none p-0 bg-transparent">
          <WelcomeWidget />
        </WidgetFrame>
      )}

      {/* Row: Continue Learning + AI Brief */}
      <div className="grid gap-4 md:grid-cols-3">
        <WidgetFrame label="Continue Learning" icon={MessageSquare} title="Continue learning" className="md:col-span-1">
          <ContinueLearningWidget />
        </WidgetFrame>
        <WidgetFrame label="AI Brief" icon={Sparkles} title="Today's AI brief" className="md:col-span-2">
          <AIBriefWidget />
        </WidgetFrame>
      </div>

      <WidgetFrame label="Smart Shortcuts" className="border-0 shadow-none p-0 bg-transparent">
        <SmartShortcuts />
      </WidgetFrame>

      {/* Personalized tail — two-column on desktop */}
      <div className="grid gap-4 md:grid-cols-2">
        {order.slice(4).map((key) => {
          switch (key) {
            case "recommendations":
              return (
                <WidgetFrame key={key} label="Recommendations" icon={Lightbulb} title="AI recommendations"
                  action={<Link to="/raman/insights" className="text-[11px] text-primary hover:underline">More</Link>}
                >
                  <RecommendationsWidget />
                </WidgetFrame>
              );
            case "chats":
              return (
                <WidgetFrame key={key} label="Recent Chats" icon={MessageSquare} title="Recent chats"
                  action={<Link to="/raman/history" className="text-[11px] text-primary hover:underline">All chats</Link>}
                >
                  <RecentChatsWidget />
                </WidgetFrame>
              );
            case "uploads":
              return (
                <WidgetFrame key={key} label="Recent Uploads" icon={FileText} title="Recent uploads"
                  action={<Link to="/raman/uploads" className="text-[11px] text-primary hover:underline">All uploads</Link>}
                >
                  <RecentUploadsWidget />
                </WidgetFrame>
              );
            case "memory":
              return (
                <WidgetFrame key={key} label="Learning Memory" icon={Brain} title="Learning memory"
                  className="md:col-span-2"
                  action={<Link to="/raman/memory" className="text-[11px] text-primary hover:underline">Open memory</Link>}
                >
                  <LearningMemoryWidget />
                </WidgetFrame>
              );
            case "mentorPreview":
              return (
                <WidgetFrame key={key} label="Mentor Preview" className="border-0 shadow-none p-0 bg-transparent md:col-span-2">
                  <MentorPreviewWidget />
                </WidgetFrame>
              );
            default:
              return null;
          }
        })}
      </div>
    </div>
  );
}
