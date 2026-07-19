import { useNavigate } from "@tanstack/react-router";
import { Bell, CheckCheck, CalendarRange, Layers, Wand2, FileText, BookOpen, Sparkles } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useNotifications, type Notification } from "@/lib/notifications";
import { useAppIdle } from "@/hooks/use-app-idle";

const ICONS: Record<Notification["kind"], any> = {
  plan: CalendarRange,
  "flashcards-due": Layers,
  "quiz-completed": Wand2,
  "note-generated": FileText,
  "pdf-ready": BookOpen,
  mission: Sparkles,
};

function relTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.round(diff / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.round(h / 24);
  return `${d}d`;
}

export function NotificationsInbox({ align = "end" }: { align?: "start" | "center" | "end" }) {
  const idle = useAppIdle();
  const { items, unread, isLoading, markAllRead, markRead } = useNotifications({ enabled: idle });
  const navigate = useNavigate();

  const today = items.filter((i) => i.group === "today");
  const earlier = items.filter((i) => i.group === "earlier");

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
          className="relative h-11 w-11 sm:h-9 sm:w-9 grid place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Bell className="size-[18px] sm:size-4" aria-hidden />
          {unread > 0 && (
            <span
              className="absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-brand text-brand-foreground text-[10px] font-bold grid place-items-center"
              aria-hidden
            >
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align={align} className="w-[360px] max-w-[calc(100vw-1rem)] p-0 rounded-2xl">
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <div>
            <div className="text-sm font-heading font-bold">Inbox</div>
            <div className="text-xs text-muted-foreground">{unread} unread</div>
          </div>
          {unread > 0 && (
            <button
              onClick={markAllRead}
              className="flex items-center gap-1 text-xs font-semibold text-brand hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded px-1"
            >
              <CheckCheck className="size-3.5" aria-hidden /> Mark all read
            </button>
          )}
        </div>

        <div className="max-h-[60vh] overflow-y-auto">
          {isLoading ? (
            <div className="p-6 text-center text-sm text-muted-foreground">Loading…</div>
          ) : items.length === 0 ? (
            <div className="p-8 text-center">
              <div className="mx-auto size-10 rounded-full bg-muted grid place-items-center mb-2">
                <Bell className="size-4 text-muted-foreground" aria-hidden />
              </div>
              <div className="text-sm font-semibold">You're all caught up</div>
              <div className="text-xs text-muted-foreground mt-1">
                New activity will appear here.
              </div>
            </div>
          ) : (
            <ul role="list" className="py-1">
              {today.length > 0 && <Section label="Today" items={today} onOpen={open} />}
              {earlier.length > 0 && <Section label="Earlier" items={earlier} onOpen={open} />}
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );

  function open(n: Notification) {
    markRead(n.id);
    navigate({ to: n.to });
  }
}

function Section({
  label,
  items,
  onOpen,
}: {
  label: string;
  items: Notification[];
  onOpen: (n: Notification) => void;
}) {
  return (
    <>
      <li className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground bg-muted/30">
        {label}
      </li>
      {items.map((n) => {
        const Icon = ICONS[n.kind];
        return (
          <li key={n.id}>
            <button
              type="button"
              onClick={() => onOpen(n)}
              className={`w-full flex items-start gap-3 px-4 py-3 hover:bg-muted/60 transition text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:-outline-offset-2 ${
                n.read ? "opacity-70" : ""
              }`}
            >
              <div className="size-8 shrink-0 rounded-xl bg-brand-soft text-brand grid place-items-center">
                <Icon className="size-4" aria-hidden />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <div className="text-sm font-semibold truncate">{n.title}</div>
                  {!n.read && <span className="size-1.5 rounded-full bg-brand shrink-0" aria-hidden />}
                </div>
                {n.body && (
                  <div className="text-xs text-muted-foreground truncate">{n.body}</div>
                )}
              </div>
              <div className="text-[10px] text-muted-foreground shrink-0 mt-0.5">
                {relTime(n.createdAt)}
              </div>
            </button>
          </li>
        );
      })}
    </>
  );
}
