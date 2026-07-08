import { createFileRoute } from "@tanstack/react-router";
import { Brain, GraduationCap, BookOpen, Flame, Target } from "lucide-react";
import { useRamanContext } from "@/lib/raman-context";

export const Route = createFileRoute("/_authenticated/raman/memory")({
  head: () => ({ meta: [{ title: "Raman Memory — Anusandhan" }] }),
  component: MemoryPage,
});

function Row({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-border/60 bg-card p-4">
      <Icon className="size-4 text-primary mt-0.5" />
      <div className="flex-1 min-w-0">
        <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
        <div className="text-sm font-medium">{value}</div>
      </div>
    </div>
  );
}

function MemoryPage() {
  const { exam, chapter, si } = useRamanContext();
  const weakest = si?.mastery?.weak?.slice(0, 3).map((t) => t.title).join(", ") || "—";
  const strongest = si?.mastery?.strong?.slice(0, 3).map((t) => t.title).join(", ") || "—";
  const streak = si?.performance?.streak?.current ?? 0;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border/60 bg-card p-5">
        <div className="flex items-center gap-2 mb-1">
          <Brain className="size-4 text-primary" />
          <h2 className="text-lg font-semibold">What Raman remembers about you</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Derived from your activity. In the next Raman turn you'll be able to edit, add personal facts, and clear memory.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Row icon={GraduationCap} label="Current exam" value={exam?.name ?? "Not selected"} />
        <Row icon={BookOpen} label="Current chapter" value={chapter?.label ?? "None yet"} />
        <Row icon={Target} label="Weak topics" value={weakest} />
        <Row icon={Target} label="Strong topics" value={strongest} />
        <Row icon={Flame} label="Study streak" value={streak > 0 ? `${streak} days` : "—"} />
      </div>
    </div>
  );
}
