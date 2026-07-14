import { Brain, Clock, Sparkles, TrendingUp, BookOpen, Layers } from "lucide-react";

type Memory = { icon: React.ComponentType<{ className?: string }>; text: string };

/**
 * RamanRemembers — derives small, human observations from real usage data.
 * No new queries; consumes values already in scope on the profile.
 */
export function RamanRemembers(props: {
  eveningRatio: number;   // 0..1 fraction of activity 17:00-23:00
  morningRatio: number;   // 0..1 fraction of activity 5:00-12:00
  flashcards: number;
  notes: number;
  accuracy: number;
  weeklyQuestions: number;
  strongTopic?: string | null;
  weakTopic?: string | null;
  longestStreak: number;
}) {
  const items: Memory[] = [];
  if (props.eveningRatio > 0.45) items.push({ icon: Clock, text: "You usually study in the evenings." });
  else if (props.morningRatio > 0.45) items.push({ icon: Clock, text: "You do your best work in the morning." });

  if (props.flashcards > props.notes && props.flashcards > 10) {
    items.push({ icon: Layers, text: "Flashcards work best for you." });
  } else if (props.notes > 10) {
    items.push({ icon: BookOpen, text: "You learn best when you take notes." });
  }

  if (props.strongTopic) items.push({ icon: TrendingUp, text: `You improved ${props.strongTopic} significantly.` });
  if (props.weakTopic) items.push({ icon: Brain, text: `${props.weakTopic} needs one more revision.` });

  if (props.longestStreak >= 7) items.push({ icon: Sparkles, text: "You've become more consistent." });
  if (props.weeklyQuestions > 0) items.push({ icon: Brain, text: `This week you solved ${props.weeklyQuestions} question${props.weeklyQuestions === 1 ? "" : "s"}.` });
  if (props.accuracy >= 70) items.push({ icon: TrendingUp, text: `Accuracy holding steady around ${props.accuracy}%.` });

  if (items.length === 0) {
    items.push({ icon: Sparkles, text: "Raman is getting to know your rhythm." });
  }

  return (
    <div className="rounded-2xl border border-border/60 bg-card/70 backdrop-blur p-5">
      <div className="flex items-center gap-2 mb-3">
        <div className="size-8 rounded-full grid place-items-center bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/20">
          <Sparkles className="size-4 text-primary" />
        </div>
        <div>
          <div className="text-sm font-semibold">Raman Remembers</div>
          <div className="text-[11px] text-muted-foreground">Personal notes from your mentor</div>
        </div>
      </div>
      <ul className="space-y-2">
        {items.slice(0, 5).map((m, i) => {
          const Icon = m.icon;
          return (
            <li
              key={i}
              className="flex items-start gap-2.5 text-sm text-foreground/85 rounded-lg px-2.5 py-2 hover:bg-muted/50 transition-colors"
              style={{ animation: `raman-in 400ms ease-out both`, animationDelay: `${i * 60}ms` }}
            >
              <Icon className="size-4 mt-0.5 text-muted-foreground shrink-0" />
              <span className="leading-snug">{m.text}</span>
            </li>
          );
        })}
      </ul>
      <style>{`@keyframes raman-in {
        0% { opacity: 0; transform: translateX(-4px); }
        100% { opacity: 1; transform: translateX(0); }
      }`}</style>
    </div>
  );
}
