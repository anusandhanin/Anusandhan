import { Link } from "@tanstack/react-router";
import { ArrowRight, Pin, Bookmark, Play } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { typeMeta } from "./icons";
import type { SearchResult } from "./types";

interface Props {
  item: SearchResult;
  onPin?: (item: SearchResult) => void;
  onBookmark?: (item: SearchResult) => void;
}

export function ResultCard({ item, onPin, onBookmark }: Props) {
  const meta = typeMeta(item.asset_type);
  const Icon = meta.icon;
  const href = item.route_to || "#";
  const when = safeAgo(item.updated_at);

  return (
    <Card className="group p-4 rounded-2xl border border-border/60 bg-card/70 hover:bg-card hover:border-border transition-all">
      <div className="flex items-start gap-3">
        <div className={`shrink-0 h-10 w-10 rounded-xl bg-muted/60 flex items-center justify-center ${meta.tone}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-wide text-muted-foreground">
            <span className={meta.tone}>{meta.label}</span>
            {item.topic && <span aria-hidden>·</span>}
            {item.topic && <span className="truncate">{item.topic}</span>}
          </div>
          <Link
            to={href}
            className="mt-0.5 block font-medium text-[15px] leading-snug truncate hover:underline"
          >
            {item.title || "Untitled"}
          </Link>
          <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="truncate">{item.subject || "General"} · {when}</span>
            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              {onPin && (
                <IconBtn label="Pin" onClick={() => onPin(item)}>
                  <Pin className="h-3.5 w-3.5" />
                </IconBtn>
              )}
              {onBookmark && (
                <IconBtn label="Bookmark" onClick={() => onBookmark(item)}>
                  <Bookmark className="h-3.5 w-3.5" />
                </IconBtn>
              )}
              <Button asChild size="sm" variant="ghost" className="h-7 px-2 text-xs">
                <Link to={href}>
                  <Play className="h-3 w-3 mr-1" /> Open
                </Link>
              </Button>
            </div>
          </div>
        </div>
        <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
      </div>
    </Card>
  );
}

function IconBtn({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="h-7 w-7 inline-flex items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
    >
      {children}
    </button>
  );
}

function safeAgo(iso?: string | null) {
  if (!iso) return "recent";
  try {
    return formatDistanceToNow(new Date(iso), { addSuffix: true });
  } catch {
    return "recent";
  }
}
