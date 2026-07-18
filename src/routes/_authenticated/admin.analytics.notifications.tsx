import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { formatDistanceToNow } from "date-fns";
import { Bell, CheckCheck, Loader2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  listMyNotifications,
  markNotificationRead,
} from "@/lib/authz/notifications.functions";

/**
 * `/admin/notifications` — in-app inbox for admin events.
 *
 * Backed by `admin_notifications`. Also carries email dispatch status so
 * users can tell whether the email version of an alert made it out.
 */
export const Route = createFileRoute("/_authenticated/admin/analytics/notifications")({
  head: () => ({
    meta: [
      { title: "Notifications — Admin" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: NotificationsPage,
});

function NotificationsPage() {
  const qc = useQueryClient();
  const list = useServerFn(listMyNotifications);
  const markRead = useServerFn(markNotificationRead);

  const { data = [], isLoading } = useQuery({
    queryKey: ["admin", "notifications"],
    queryFn: () => list(),
    refetchInterval: 30_000,
  });

  const markMut = useMutation({
    mutationFn: (v: { id?: string | null; all?: boolean }) => markRead({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "notifications"] }),
  });

  const unread = data.filter((n) => !n.read_at);

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 space-y-4">
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-primary" />
          <h1 className="text-xl font-semibold">Notifications</h1>
          {unread.length > 0 ? <Badge>{unread.length} unread</Badge> : null}
        </div>
        <Button
          variant="ghost" size="sm" disabled={unread.length === 0 || markMut.isPending}
          onClick={() => markMut.mutate({ all: true })}
        >
          <CheckCheck className="h-4 w-4 mr-1" /> Mark all read
        </Button>
      </header>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
      ) : data.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          You have no notifications yet.
        </Card>
      ) : (
        <div className="space-y-2">
          {data.map((n) => (
            <Card
              key={n.id}
              className={`p-4 ${n.read_at ? "opacity-70" : "border-primary/30"}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="font-medium truncate">{n.subject}</div>
                    <Badge variant="outline" className="text-[10px]">{n.category}</Badge>
                    {n.email_status ? (
                      <Badge
                        variant={n.email_status === "sent" ? "secondary" : "outline"}
                        className="text-[10px]"
                      >email: {n.email_status}</Badge>
                    ) : null}
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground whitespace-pre-wrap">{n.body}</p>
                  <div className="mt-2 text-xs text-muted-foreground">
                    {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                  </div>
                </div>
                {!n.read_at ? (
                  <Button
                    variant="ghost" size="sm"
                    onClick={() => markMut.mutate({ id: n.id })}
                  >
                    Mark read
                  </Button>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
