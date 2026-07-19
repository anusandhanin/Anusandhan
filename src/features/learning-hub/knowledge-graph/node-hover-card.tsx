import { BookOpen, StickyNote, Target, Bookmark, Clock } from "lucide-react";
import type { GraphNode } from "./types";
import { KIND_LABEL, STATE_COLOR } from "./node-visuals";

export function NodeHoverCard({ node }: { node: GraphNode }) {
  const c = node.counters;
  const color = STATE_COLOR[node.state];
  return (
    <div className="w-64 rounded-xl border border-border/70 bg-popover shadow-lg p-3 text-sm">
      <div className="flex items-center gap-2">
        <span className={`h-2 w-2 rounded-full ${color.dot}`} />
        <span className="text-xs uppercase tracking-wide text-muted-foreground">
          {KIND_LABEL[node.kind]}
        </span>
      </div>
      <div className="mt-1 font-semibold leading-tight">{node.label}</div>
      <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
        <span>{color.label}</span>
        <span className="font-medium text-foreground">{node.mastery}% mastery</span>
      </div>
      <div className="mt-3 h-1.5 rounded-full bg-muted overflow-hidden">
        <div
          className={color.dot}
          style={{ width: `${node.mastery}%`, height: "100%" }}
        />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <Stat icon={Target} label="Questions" value={c.questions} />
        <Stat icon={StickyNote} label="Flashcards" value={c.flashcards} />
        <Stat icon={BookOpen} label="Notes" value={c.notes} />
        <Stat icon={Bookmark} label="Bookmarks" value={c.bookmarks} />
        {c.revisionDue > 0 && (
          <Stat icon={Clock} label="Revision due" value={c.revisionDue} highlight />
        )}
      </div>
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  highlight,
}: {
  icon: typeof Target;
  label: string;
  value: number;
  highlight?: boolean;
}) {
  return (
    <div className={`flex items-center gap-1.5 ${highlight ? "text-amber-600" : ""}`}>
      <Icon className="h-3.5 w-3.5" />
      <span className="text-muted-foreground">{label}</span>
      <span className="ml-auto font-medium text-foreground">{value}</span>
    </div>
  );
}
