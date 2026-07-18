import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { Loader2, MonitorSmartphone, ShieldAlert, KeyRound, LogOut, Search } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { StepUpDialog } from "@/components/admin/step-up-dialog";
import {
  listUserSessions, revokeSession, revokeAllUserSessions, forcePasswordReset,
  type SessionRow,
} from "@/lib/authz/sessions.functions";
import { listUsersWithRoles, type UserRoleRow } from "@/lib/admin-roles.functions";

/**
 * `/admin/sessions` — Super Admin session viewer.
 *
 * Look up a user by email or id, list every active auth session, revoke
 * individual sessions, revoke all, or force a password reset. Every
 * mutation requires a fresh step-up proof.
 */
export const Route = createFileRoute("/_authenticated/admin/users/sessions")({
  head: () => ({
    meta: [
      { title: "Sessions — Admin" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SessionsPage,
});

function isStepUp(e: unknown): boolean {
  const m = (e as Error)?.message ?? "";
  return /step[-_ ]up/i.test(m) || /step_up_required/.test(m);
}

function SessionsPage() {
  const qc = useQueryClient();
  const listUsers = useServerFn(listUsersWithRoles);
  const listSessions = useServerFn(listUserSessions);
  const revoke = useServerFn(revokeSession);
  const revokeAll = useServerFn(revokeAllUserSessions);
  const resetPw = useServerFn(forcePasswordReset);

  const [selected, setSelected] = useState<UserRoleRow | null>(null);
  const [q, setQ] = useState("");
  const [confirm, setConfirm] = useState<null | {
    kind: "revoke" | "revoke_all" | "reset_pw";
    session?: SessionRow;
  }>(null);
  const [reason, setReason] = useState("");
  const [stepUpOpen, setStepUpOpen] = useState(false);
  const [pendingRetry, setPendingRetry] = useState<null | (() => void)>(null);

  const { data: users = [] } = useQuery({
    queryKey: ["admin", "sessions", "users"],
    queryFn: () => listUsers({ data: {} }),
  });

  const { data: sessions = [], isLoading: loadingSessions } = useQuery({
    queryKey: ["admin", "sessions", "list", selected?.userId],
    queryFn: () => (selected ? listSessions({ data: { userId: selected.userId } }) : Promise.resolve([])),
    enabled: !!selected,
  });

  const invalidate = () =>
    qc.invalidateQueries({ queryKey: ["admin", "sessions", "list", selected?.userId] });

  const wrap = <V,>(fn: (v: V) => Promise<unknown>, label: string) => useMutation({
    mutationFn: (v: V) => fn(v),
    onSuccess: () => { toast.success(label); invalidate(); },
    onError: (e: Error, v: V) => {
      if (isStepUp(e)) {
        setPendingRetry(() => () => (fn as (x: V) => Promise<unknown>)(v));
        setStepUpOpen(true);
        return;
      }
      toast.error(e.message);
    },
  });

  const revokeMut = wrap<{ userId: string; sessionId: string; reason?: string }>(
    (v) => revoke({ data: v }), "Session revoked",
  );
  const revokeAllMut = wrap<{ userId: string; scope: "others" | "global"; reason?: string }>(
    (v) => revokeAll({ data: v }), "All sessions revoked",
  );
  const resetPwMut = wrap<{ userId: string; reason?: string }>(
    (v) => resetPw({ data: v }), "Password reset email sent",
  );

  const filteredUsers = users.filter((u) => {
    const n = q.trim().toLowerCase();
    if (!n) return true;
    return (u.email ?? "").toLowerCase().includes(n) || u.userId.toLowerCase().includes(n);
  }).slice(0, 20);

  const doConfirm = () => {
    if (!selected || !confirm) return;
    const r = reason.trim() || undefined;
    if (confirm.kind === "revoke" && confirm.session) {
      revokeMut.mutate({ userId: selected.userId, sessionId: confirm.session.id, reason: r });
    } else if (confirm.kind === "revoke_all") {
      revokeAllMut.mutate({ userId: selected.userId, scope: "global", reason: r });
    } else if (confirm.kind === "reset_pw") {
      resetPwMut.mutate({ userId: selected.userId, reason: r });
    }
    setConfirm(null); setReason("");
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 space-y-4">
      <header className="flex items-center gap-2">
        <MonitorSmartphone className="h-5 w-5 text-primary" />
        <h1 className="text-xl font-semibold">Sessions</h1>
        <Badge variant="outline">Super Admin</Badge>
      </header>

      <Card className="p-4 space-y-3">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-8" placeholder="Search by email or user id"
            value={q} onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div className="max-h-56 overflow-y-auto rounded border divide-y">
          {filteredUsers.length === 0 ? (
            <div className="p-3 text-sm text-muted-foreground">No matches.</div>
          ) : filteredUsers.map((u) => (
            <button
              key={u.userId}
              onClick={() => setSelected(u)}
              className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-muted/50 ${
                selected?.userId === u.userId ? "bg-muted" : ""
              }`}
            >
              <span className="truncate">
                <span className="font-medium">{u.email ?? "(no email)"}</span>{" "}
                <span className="text-xs text-muted-foreground">{u.userId}</span>
              </span>
              <span className="flex gap-1">
                {u.roles.map((r) => <Badge key={r} variant="secondary" className="text-xs">{r}</Badge>)}
              </span>
            </button>
          ))}
        </div>
      </Card>

      {selected ? (
        <Card className="p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-medium">{selected.email}</div>
              <div className="text-xs text-muted-foreground">{selected.userId}</div>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline" size="sm"
                onClick={() => setConfirm({ kind: "reset_pw" })}
                disabled={resetPwMut.isPending}
              >
                <KeyRound className="h-3.5 w-3.5 mr-1" /> Force password reset
              </Button>
              <Button
                variant="destructive" size="sm"
                onClick={() => setConfirm({ kind: "revoke_all" })}
                disabled={revokeAllMut.isPending}
              >
                <LogOut className="h-3.5 w-3.5 mr-1" /> Revoke all sessions
              </Button>
            </div>
          </div>

          {loadingSessions ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : sessions.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              No active sessions.
            </div>
          ) : (
            <ul className="divide-y">
              {sessions.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="text-sm truncate">
                      {s.userAgent ?? "Unknown device"}
                    </div>
                    <div className="text-xs text-muted-foreground flex flex-wrap gap-2">
                      <span>IP: {s.ip ?? "—"}</span>
                      <span>·</span>
                      <span>Last refreshed {s.refreshedAt ? formatDistanceToNow(new Date(s.refreshedAt), { addSuffix: true }) : "—"}</span>
                      {s.aal ? <><span>·</span><Badge variant="outline" className="text-[10px]">{s.aal}</Badge></> : null}
                    </div>
                  </div>
                  <Button
                    variant="ghost" size="sm"
                    onClick={() => setConfirm({ kind: "revoke", session: s })}
                    disabled={revokeMut.isPending}
                  >
                    Revoke
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          Select a user to inspect their sessions.
        </Card>
      )}

      <AlertDialog open={!!confirm} onOpenChange={(o: boolean) => { if (!o) { setConfirm(null); setReason(""); } }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4" />
              {confirm?.kind === "reset_pw" ? "Force password reset" :
                confirm?.kind === "revoke_all" ? "Revoke all sessions" : "Revoke session"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.kind === "reset_pw"
                ? "This ends every active session and emails a recovery link. The user won't be able to sign in with their current password."
                : confirm?.kind === "revoke_all"
                  ? "This ends every active session for this user, everywhere. They'll be signed out immediately."
                  : "This ends the selected session. The device using it will be signed out."}
              {" "}You'll be asked to re-verify your identity.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <label className="text-sm font-medium">Reason (recorded in audit log)</label>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Optional" />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={doConfirm} className="bg-destructive hover:bg-destructive/90">
              Continue
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <StepUpDialog
        open={stepUpOpen}
        onOpenChange={(o: boolean) => { setStepUpOpen(o); if (!o) setPendingRetry(null); }}
        onVerified={() => { const fn = pendingRetry; setPendingRetry(null); fn?.(); }}
        actionLabel="manage sessions"
      />
    </div>
  );
}
