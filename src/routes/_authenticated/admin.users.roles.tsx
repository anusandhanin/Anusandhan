import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ShieldCheck, ShieldOff, UserCog, Loader2, Mail, History,
  Copy, Filter, Users, ArrowLeft,
} from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { AppShell } from "@/components/site/app-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectTrigger, SelectContent, SelectItem, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth";
import {
  listUsersWithRoles, grantRole, revokeRole,
  getMyPermissions, listAuditLog, listInvitations,
  createInvitation, revokeInvitation,
  type UserRoleRow, type AuditEntry, type InvitationRow,
} from "@/lib/admin-roles.functions";
import {
  type AppRole, ROLE_LABEL, ROLE_RANK, canRevoke,
} from "@/lib/authz/permissions";
import { StepUpDialog } from "@/components/admin/step-up-dialog";

/**
 * `/admin/roles` — hierarchical role management console.
 *
 * The parent `admin.tsx` gate ensures every viewer has some admin tier.
 * This surface then uses `getMyPermissions` (server-authoritative) to
 * decide which controls to show; every mutation is re-authorized on the
 * server and written to the immutable audit log.
 */
export const Route = createFileRoute("/_authenticated/admin/users/roles")({
  head: () => ({
    meta: [
      { title: "Roles — Admin" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: RolesPage,
});

const ROLE_BADGE_STYLE: Record<AppRole, string> = {
  super_admin: "bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30",
  admin: "bg-primary/15 text-primary border-primary/30",
  moderator: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30",
  editor: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  support: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  student: "bg-muted text-muted-foreground border-border",
};

function RoleBadge({ role }: { role: AppRole }) {
  return (
    <Badge variant="outline" className={ROLE_BADGE_STYLE[role]}>
      {ROLE_LABEL[role]}
    </Badge>
  );
}

function RolesPage() {
  const { user } = useAuth();
  const me = useServerFn(getMyPermissions);
  const perms = useQuery({ queryKey: ["me", "perms"], queryFn: () => me() });

  return (
    <AppShell>
      <div className="container mx-auto max-w-6xl space-y-6 py-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              <UserCog className="size-3.5" /> Admin · Access control
            </div>
            <h1 className="mt-1 font-heading text-3xl font-bold">Role management</h1>
            <p className="text-sm text-muted-foreground">
              Server-authorized. Every change is audited and immutable.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {perms.data?.roles.map((r) => <RoleBadge key={r} role={r} />)}
            <Button variant="ghost" size="sm" asChild>
              <Link to="/admin"><ArrowLeft className="size-4" /> Admin panel</Link>
            </Button>
          </div>
        </header>

        <Tabs defaultValue="users" className="space-y-4">
          <TabsList>
            <TabsTrigger value="users"><Users className="size-4" /> Users</TabsTrigger>
            {perms.data?.capabilities["roles.invite"] && (
              <TabsTrigger value="invites"><Mail className="size-4" /> Invitations</TabsTrigger>
            )}
            {perms.data?.capabilities["roles.audit.view"] && (
              <TabsTrigger value="audit"><History className="size-4" /> Audit log</TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="users">
            <UsersTab
              actorId={user?.id ?? null}
              actorRoles={perms.data?.roles ?? []}
              grantable={perms.data?.grantable ?? []}
            />
          </TabsContent>
          {perms.data?.capabilities["roles.invite"] && (
            <TabsContent value="invites">
              <InvitesTab grantable={perms.data.grantable} />
            </TabsContent>
          )}
          {perms.data?.capabilities["roles.audit.view"] && (
            <TabsContent value="audit"><AuditTab /></TabsContent>
          )}
        </Tabs>
      </div>
    </AppShell>
  );
}

// ---------------------------------------------------------------------------
// Users tab
// ---------------------------------------------------------------------------
function UsersTab({
  actorId, actorRoles, grantable,
}: { actorId: string | null; actorRoles: AppRole[]; grantable: AppRole[] }) {
  const qc = useQueryClient();
  const list = useServerFn(listUsersWithRoles);
  const grant = useServerFn(grantRole);
  const revoke = useServerFn(revokeRole);

  const [q, setQ] = useState("");
  const [roleFilter, setRoleFilter] = useState<AppRole | "all">("all");
  const [pending, setPending] = useState<
    | { kind: "grant" | "revoke"; user: UserRoleRow; role: AppRole }
    | null
  >(null);
  const [reason, setReason] = useState("");

  // Step-up: when the server returns `step_up_required`, we pop the dialog
  // and retry the mutation once the proof is minted.
  const [stepUpOpen, setStepUpOpen] = useState(false);
  const [pendingRetry, setPendingRetry] = useState<null | (() => void)>(null);

  const isStepUpError = (e: unknown): boolean => {
    const msg = (e as Error)?.message ?? "";
    return /step[-_ ]up/i.test(msg) || /step_up_required/.test(msg);
  };

  const { data = [], isLoading, error } = useQuery({
    queryKey: ["admin", "roles", "users"],
    queryFn: () => list({ data: {} }),
  });

  const invalidate = () =>
    qc.invalidateQueries({ queryKey: ["admin", "roles"] });

  const grantMut = useMutation({
    mutationFn: (v: { userId: string; role: AppRole; reason?: string }) => grant({ data: v }),
    onSuccess: (_r, v) => { toast.success(`Granted ${ROLE_LABEL[v.role]}`); invalidate(); },
    onError: (e: Error, v) => {
      if (isStepUpError(e)) {
        setPendingRetry(() => () => grantMut.mutate(v));
        setStepUpOpen(true);
        return;
      }
      toast.error(e.message);
    },
  });
  const revokeMut = useMutation({
    mutationFn: (v: { userId: string; role: AppRole; reason?: string }) => revoke({ data: v }),
    onSuccess: (_r, v) => { toast.success(`Revoked ${ROLE_LABEL[v.role]}`); invalidate(); },
    onError: (e: Error, v) => {
      if (isStepUpError(e)) {
        setPendingRetry(() => () => revokeMut.mutate(v));
        setStepUpOpen(true);
        return;
      }
      toast.error(e.message);
    },
  });

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return data.filter((u: UserRoleRow) => {
      if (roleFilter !== "all" && !u.roles.includes(roleFilter)) return false;
      if (!needle) return true;
      return (
        (u.email ?? "").toLowerCase().includes(needle) ||
        (u.displayName ?? "").toLowerCase().includes(needle) ||
        u.userId.toLowerCase().includes(needle)
      );
    });
  }, [data, q, roleFilter]);

  const confirmAction = () => {
    if (!pending) return;
    const payload = {
      userId: pending.user.userId,
      role: pending.role,
      reason: reason.trim() || undefined,
    };
    if (pending.kind === "grant") grantMut.mutate(payload);
    else revokeMut.mutate(payload);
    setPending(null);
    setReason("");
  };


  return (
    <>
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <div className="flex flex-1 items-center gap-2">
            <Input
              placeholder="Search by email, name, or user id…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="max-w-md"
            />
          </div>
          <div className="flex items-center gap-2">
            <Filter className="size-4 text-muted-foreground" />
            <Select value={roleFilter} onValueChange={(v) => setRoleFilter(v as AppRole | "all")}>
              <SelectTrigger className="w-44"><SelectValue placeholder="All roles" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All roles</SelectItem>
                {(["super_admin","admin","moderator","editor","support","student"] as AppRole[]).map((r) => (
                  <SelectItem key={r} value={r}>{ROLE_LABEL[r]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center gap-2 p-8 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Loading users…
          </div>
        ) : error ? (
          <div className="p-8 text-sm text-destructive">
            Couldn't load users: {(error as Error).message}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-sm text-muted-foreground">No users match.</div>
        ) : (
          <ul className="divide-y divide-border">
            {filtered.map((u) => {
              const highest = u.roles.length
                ? u.roles.reduce((b, r) => (ROLE_RANK[r] > ROLE_RANK[b] ? r : b), u.roles[0])
                : null;
              const isSelf = u.userId === actorId;
              const busy =
                (grantMut.isPending && grantMut.variables?.userId === u.userId) ||
                (revokeMut.isPending && revokeMut.variables?.userId === u.userId);
              const canGrant = grantable.filter((r) => !u.roles.includes(r));
              const revokable = u.roles.filter((r) => canRevoke(actorRoles, r) && !(r === "admin" && isSelf));
              return (
                <li key={u.userId}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-medium">
                        {u.displayName ?? u.email ?? "(no email)"}
                      </span>
                      {u.displayName && u.email && (
                        <span className="truncate text-sm text-muted-foreground">{u.email}</span>
                      )}
                      {isSelf && <Badge variant="outline">You</Badge>}
                      {highest && <RoleBadge role={highest} />}
                      {u.roles.filter((r) => r !== highest).map((r) => <RoleBadge key={r} role={r} />)}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
                      <span className="font-mono">{u.userId}</span>
                      <span>Joined {formatDistanceToNow(new Date(u.createdAt), { addSuffix: true })}</span>
                      <span>
                        Last seen{" "}
                        {u.lastSignInAt
                          ? formatDistanceToNow(new Date(u.lastSignInAt), { addSuffix: true })
                          : "never"}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {revokable.map((r) => (
                      <Button
                        key={`rev-${r}`} size="sm" variant="outline" disabled={busy}
                        onClick={() => setPending({ kind: "revoke", user: u, role: r })}
                      >
                        <ShieldOff className="size-4" /> Revoke {ROLE_LABEL[r]}
                      </Button>
                    ))}
                    {canGrant.length > 0 && (
                      <Select
                        onValueChange={(v) =>
                          setPending({ kind: "grant", user: u, role: v as AppRole })
                        }
                        value=""
                      >
                        <SelectTrigger className="w-40" disabled={busy}>
                          <ShieldCheck className="mr-2 size-4" />
                          <SelectValue placeholder="Grant role…" />
                        </SelectTrigger>
                        <SelectContent>
                          {canGrant.map((r) => (
                            <SelectItem key={r} value={r}>{ROLE_LABEL[r]}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <AlertDialog open={!!pending} onOpenChange={(o) => { if (!o) { setPending(null); setReason(""); } }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pending?.kind === "grant" ? "Grant" : "Revoke"} {pending && ROLE_LABEL[pending.role]}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pending && (
                <>
                  This will {pending.kind === "grant" ? "grant" : "revoke"}{" "}
                  <strong>{ROLE_LABEL[pending.role]}</strong>{" "}
                  {pending.kind === "grant" ? "to" : "from"}{" "}
                  <strong>{pending.user.email ?? pending.user.userId}</strong>. The change is logged
                  to the immutable audit trail.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <Label htmlFor="reason">Reason (optional)</Label>
            <Textarea
              id="reason" value={reason} onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Escalation ticket #1234"
              maxLength={500}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmAction}
              className={pending?.kind === "revoke" ? "bg-destructive hover:bg-destructive/90" : ""}
            >
              Confirm {pending?.kind}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <StepUpDialog
        open={stepUpOpen}
        onOpenChange={(o: boolean) => { setStepUpOpen(o); if (!o) setPendingRetry(null); }}
        onVerified={() => { const fn = pendingRetry; setPendingRetry(null); fn?.(); }}
        actionLabel="change roles"
      />
    </>
  );
}


// ---------------------------------------------------------------------------
// Invitations tab
// ---------------------------------------------------------------------------
function InvitesTab({ grantable }: { grantable: AppRole[] }) {
  const qc = useQueryClient();
  const list = useServerFn(listInvitations);
  const create = useServerFn(createInvitation);
  const revoke = useServerFn(revokeInvitation);

  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AppRole>(grantable[0] ?? "support");
  const [lastLink, setLastLink] = useState<string | null>(null);

  const { data = [], isLoading } = useQuery({
    queryKey: ["admin", "roles", "invites"],
    queryFn: () => list(),
  });

  const createMut = useMutation({
    mutationFn: (v: { email: string; role: AppRole }) => create({ data: v }),
    onSuccess: (inv) => {
      const link = `${window.location.origin}/auth?invite=${inv.token}`;
      setLastLink(link);
      toast.success(`Invitation sent to ${inv.email}`);
      qc.invalidateQueries({ queryKey: ["admin", "roles", "invites"] });
      setOpen(false);
      setEmail("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const revokeMut = useMutation({
    mutationFn: (id: string) => revoke({ data: { id } }),
    onSuccess: () => {
      toast.success("Invitation revoked");
      qc.invalidateQueries({ queryKey: ["admin", "roles", "invites"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
        <div>
          <h2 className="font-semibold">Pending invitations</h2>
          <p className="text-xs text-muted-foreground">
            Invite new admins by email. The one-time link is shown once — copy it now.
          </p>
        </div>
        <Button onClick={() => setOpen(true)} disabled={grantable.length === 0}>
          <Mail className="size-4" /> Invite by email
        </Button>
      </div>

      {lastLink && (
        <div className="flex items-center gap-3 border-b border-border bg-primary/5 px-5 py-3 text-sm">
          <span className="font-medium">Invite link:</span>
          <code className="flex-1 truncate rounded bg-background px-2 py-1 font-mono text-xs">
            {lastLink}
          </code>
          <Button size="sm" variant="outline"
            onClick={() => { navigator.clipboard.writeText(lastLink); toast.success("Copied"); }}>
            <Copy className="size-3.5" /> Copy
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setLastLink(null)}>Dismiss</Button>
        </div>
      )}

      {isLoading ? (
        <div className="p-6 text-sm text-muted-foreground">Loading…</div>
      ) : data.length === 0 ? (
        <div className="p-6 text-sm text-muted-foreground">No invitations yet.</div>
      ) : (
        <ul className="divide-y divide-border">
          {data.map((inv: InvitationRow) => (
            <li key={inv.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{inv.email}</span>
                  <RoleBadge role={inv.role} />
                  <Badge variant={inv.status === "pending" ? "outline" : "secondary"}>
                    {inv.status}
                  </Badge>
                </div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  Sent {formatDistanceToNow(new Date(inv.createdAt), { addSuffix: true })}
                  {inv.status === "pending" && (
                    <> · expires {formatDistanceToNow(new Date(inv.expiresAt), { addSuffix: true })}</>
                  )}
                </div>
              </div>
              {inv.status === "pending" && (
                <Button size="sm" variant="outline"
                  disabled={revokeMut.isPending}
                  onClick={() => revokeMut.mutate(inv.id)}>
                  Revoke
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite a new admin</DialogTitle>
            <DialogDescription>
              They'll receive an invitation link scoped to <strong>{ROLE_LABEL[role]}</strong>.
              The link is valid for 14 days.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="invite-email">Email</Label>
              <Input id="invite-email" type="email" value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="colleague@example.com" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="invite-role">Role</Label>
              <Select value={role} onValueChange={(v) => setRole(v as AppRole)}>
                <SelectTrigger id="invite-role"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {grantable.map((r) => (
                    <SelectItem key={r} value={r}>{ROLE_LABEL[r]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              disabled={createMut.isPending || !email}
              onClick={() => createMut.mutate({ email, role })}
            >
              {createMut.isPending && <Loader2 className="size-4 animate-spin" />}
              Send invitation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Audit tab
// ---------------------------------------------------------------------------
function AuditTab() {
  const list = useServerFn(listAuditLog);
  const { data = [], isLoading } = useQuery({
    queryKey: ["admin", "roles", "audit"],
    queryFn: () => list(),
  });
  return (
    <Card className="overflow-hidden">
      {isLoading ? (
        <div className="p-6 text-sm text-muted-foreground">Loading audit log…</div>
      ) : data.length === 0 ? (
        <div className="p-6 text-sm text-muted-foreground">No events yet.</div>
      ) : (
        <ul className="divide-y divide-border">
          {data.map((e: AuditEntry) => (
            <li key={e.id} className="px-5 py-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="capitalize">{e.action.replace("_", " ")}</Badge>
                <RoleBadge role={e.role} />
                <span className="font-medium">{e.targetEmail ?? e.targetId}</span>
                <span className="text-muted-foreground">
                  · {formatDistanceToNow(new Date(e.createdAt), { addSuffix: true })}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
                <span>Actor: <span className="font-mono">{e.actorId ?? "system"}</span></span>
                {e.ip && <span>IP: {e.ip}</span>}
                {e.userAgent && <span className="truncate max-w-md">UA: {e.userAgent}</span>}
                {e.reason && <span>Reason: {e.reason}</span>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
