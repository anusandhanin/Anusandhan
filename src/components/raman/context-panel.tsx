// Rich "Raman knows" context strip — quiet, warm surface that fits the
// canvas visual language. Reused inside Tutor and Mentor.
import { useRamanContext } from "@/lib/raman-context";
import { Chip, Eyebrow, Surface, type ChipTone } from "@/components/canvas";
import {
  GraduationCap, BookOpen, Flame, TrendingDown, TrendingUp,
  Target, Clock,
} from "lucide-react";

export function RamanContextPanel({ compact = false }: { compact?: boolean }) {
  const { exam, chapter, si } = useRamanContext();
  const perf = si?.performance;
  const weak = si?.mastery?.weak?.[0];
  const strong = si?.mastery?.strong?.[0];
  const dueToday = si?.revision?.due_today?.length ?? 0;
  const overdue = si?.revision?.overdue?.length ?? 0;
  const readiness = perf?.exam_readiness ? Math.round(perf.exam_readiness) : null;
  const streak = perf?.streak?.current ?? 0;
  const topRec = si?.recommendations?.[0];

  const chips: Array<{ icon: React.ComponentType<{ className?: string }>; label: string; tone: ChipTone }> = [];
  if (exam) chips.push({ icon: GraduationCap, label: exam.short_name ?? exam.name, tone: "blue" });
  if (chapter?.label) chips.push({ icon: BookOpen, label: chapter.label, tone: "neutral" });
  if (readiness !== null) chips.push({ icon: Target, label: `Readiness ${readiness}%`, tone: "emerald" });
  if (streak > 0) chips.push({ icon: Flame, label: `${streak}-day streak`, tone: "orange" });
  if (weak) chips.push({ icon: TrendingDown, label: `Weak: ${weak.title ?? weak.subject ?? "topic"}`, tone: "coral" });
  if (strong && !compact) chips.push({ icon: TrendingUp, label: `Strong: ${strong.title ?? strong.subject ?? "topic"}`, tone: "cyan" });
  if (overdue > 0) chips.push({ icon: Clock, label: `${overdue} overdue revision`, tone: "yellow" });
  else if (dueToday > 0) chips.push({ icon: Clock, label: `${dueToday} revision due today`, tone: "yellow" });

  if (!chips.length && !topRec) return null;

  return (
    <Surface tone="tinted" className="space-y-3">
      <Eyebrow>What Raman knows</Eyebrow>
      <div className="flex flex-wrap gap-1.5">
        {chips.map((c, i) => {
          const Icon = c.icon;
          return (
            <Chip key={i} tone={c.tone}>
              <Icon className="size-3" /> {c.label}
            </Chip>
          );
        })}
      </div>
      {topRec && !compact && (
        <p className="text-sm text-canvas-ink/70 leading-relaxed">
          <span className="font-medium text-canvas-ink">Suggested next: </span>
          {topRec.title ?? topRec.reason ?? ""}
        </p>
      )}
    </Surface>
  );
}
