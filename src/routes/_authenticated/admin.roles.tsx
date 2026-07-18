import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ShieldCheck, ShieldOff, UserCog, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/site/app-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/lib/auth";
import {
  listUsersWithRoles,
  grantRole,
  revokeRole,
  type AppRole,
  type UserRoleRow,
} from "@/lib/admin-roles.functions";

/**
 * `/admin/roles` — grant and revoke admin/student roles without SQL.
 *
 * The parent `admin.tsx` layout already enforces the admin gate, so this
 * leaf assumes the caller is authorized. Server functions re-check
 * authorization defensively.
 */
export const Route = createFileRoute("/_authenticated/admin/roles")({
  head: () => ({
    meta: [
      { title: "Roles — Admin" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: RolesPage,
});

function RolesPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const list = useServerFn(listUsersWithRoles);
  const grant = useServerFn(grantRole);
  const revoke = useServerFn(revokeRole);
  const [q, setQ] = useState("");

  const { data = [], isLoading, error } = useQuery({
    queryKey: ["admin", "roles"],
    queryFn: () => list(),
  });

  const grantMut = useMutation({
    mutationFn: (v: { userId: string; role: AppRole }) => grant({ data: v }),
    onSuccess: (_r, v) => {
      toast.success(`Granted ${v.role}`);
      qc.invalidateQueries({ queryKey: ["admin", "roles"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const revokeMut = useMutation({
    mutationFn: (v: { userId: string; role: AppRole }) => revoke({ data: v }),
    onSuccess: (_r, v) => {
      toast.success(`Revoked ${v.role}`);
      qc.invalidateQueries({ queryKey: ["admin", "roles"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const filtered = data.filter((u: UserRoleRow) => {
    if (!q) return true;
    const needle = q.toLowerCase();
    return (
      (u.email ?? "").toLowerCase().includes(needle) ||
      u.userId.toLowerCase().includes(needle)
    );
  });

  return (
    <AppShell>
      <div className="container mx-auto max-w-5xl space-y-6 py-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              <UserCog className="size-3.5" /> Admin · Roles
            </div>
            <h1 className="mt-1 font-heading text-3xl font-bold">Role management</h1>
            <p className="text-sm text-muted-foreground">
              Grant or revoke the <code className="rounded bg-muted px-1">admin</code> role without touching SQL.
              You can't revoke your own admin role from this screen.
            </p>
          </div>
          <Input
            placeholder="Search by email or user id…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="w-72"
          />
        </header>

        <Card className="overflow-hidden">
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
              {filtered.map((u: UserRoleRow) => {
                const isAdmin = u.roles.includes("admin");
                const isSelf = u.userId === user?.id;
                const busy =
                  (grantMut.isPending && grantMut.variables?.userId === u.userId) ||
                  (revokeMut.isPending && revokeMut.variables?.userId === u.userId);
                return (
                  <li
                    key={u.userId}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-medium">
                          {u.email ?? "(no email)"}
                        </span>
                        {isSelf && <Badge variant="outline">You</Badge>}
                        {isAdmin && (
                          <Badge className="bg-primary/10 text-primary">admin</Badge>
                        )}
                      </div>
                      <div className="mt-0.5 font-mono text-xs text-muted-foreground">
                        {u.userId}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {isAdmin ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy || isSelf}
                          onClick={() =>
                            revokeMut.mutate({ userId: u.userId, role: "admin" })
                          }
                          title={isSelf ? "You cannot revoke your own admin role" : undefined}
                        >
                          <ShieldOff className="size-4" /> Revoke admin
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            grantMut.mutate({ userId: u.userId, role: "admin" })
                          }
                        >
                          <ShieldCheck className="size-4" /> Grant admin
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
