/**
 * Raman Remembers — living memory widget.
 *
 * Replaces the flat "3 concepts mastered" line with a short mentor
 * observation about the learner's progression.
 */
import { useRamanContext } from "@/lib/raman-context";
import { Brain } from "lucide-react";
import { WidgetEmpty } from "./widget-frame";

export function RamanRemembers() {
  const { si } = useRamanContext();
  const improved = si?.mastery?.recently_improved?.[0];
  const declined = si?.mastery?.recently_declined?.[0];
  const strong = si?.mastery?.strong?.[0];
  const weak = si?.mastery?.weak?.[0];

  const notes: string[] = [];
  if (improved && weak && improved.title === weak.title) {
    notes.push(`Last week you struggled with ${weak.title}. Today it's back on track — excellent recovery.`);
  } else if (improved) {
    notes.push(`${improved.title} has been trending up for you this week. Nice work.`);
  }
  if (declined && (!improved || declined.title !== improved.title)) {
    notes.push(`${declined.title} slipped a little recently — worth a short revision pass.`);
  }
  if (!notes.length && strong) {
    notes.push(`${strong.title} is one of your strongest concepts right now. Let's build the next one on top of it.`);
  }
  if (!notes.length) {
    return <WidgetEmpty
      title="Raman is still learning about you"
      body="A few sessions in and this space fills with observations about your progress."
    />;
  }

  return (
    <div className="space-y-2">
      {notes.map((n, i) => (
        <p key={i} className="flex gap-2 text-sm leading-relaxed text-foreground/90">
          <Brain className="mt-0.5 size-4 text-primary shrink-0" aria-hidden="true" />
          <span>{n}</span>
        </p>
      ))}
    </div>
  );
}
