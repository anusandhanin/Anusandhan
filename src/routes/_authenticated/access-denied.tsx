import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { z } from "zod";
import { AppShell } from "@/components/site/app-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/lib/auth";

const searchSchema = z.object({
  from: z.string().optional(),
  required: z.string().optional(),
});

/**
 * `/access-denied` — authenticated 403 surface.
 *
 * Rendered when a signed-in user hits a route their role does not permit
 * (currently the `/admin/*` subtree for non-admins). Preserves the blocked
 * URL and the required role so support and the user can see what was
 * attempted instead of a silent redirect.
 */
export const Route = createFileRoute("/_authenticated/access-denied")({
  head: () => ({
    meta: [
      { title: "Access denied — Anusandhan" },
      { name: "robots", content: "noindex" },
    ],
  }),
  validateSearch: searchSchema,
  component: AccessDeniedPage,
});

function AccessDeniedPage() {
  const { from, required } = Route.useSearch();
  const { user } = useAuth();

  return (
    <AppShell>
      <div className="mx-auto max-w-xl py-16">
        <Card className="p-8 space-y-5">
          <div className="flex items-start gap-4">
            <div className="grid size-12 place-items-center rounded-2xl bg-destructive/10 text-destructive">
              <ShieldAlert className="size-6" />
            </div>
            <div>
              <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                403 · Access denied
              </div>
              <h1 className="mt-1 font-heading text-2xl font-bold">
                You don't have permission to view this page.
              </h1>
            </div>
          </div>

          <p className="text-sm text-muted-foreground">
            {required
              ? `This surface requires the "${required}" role. Ask an existing admin to grant it from Admin → Roles.`
              : "This surface requires a role your account doesn't currently have."}
          </p>

          <dl className="rounded-xl border border-border bg-muted/30 p-4 text-xs">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Signed in as</dt>
              <dd className="font-mono">{user?.email ?? user?.id ?? "unknown"}</dd>
            </div>
            {from ? (
              <div className="mt-2 flex justify-between gap-4">
                <dt className="text-muted-foreground">Blocked URL</dt>
                <dd className="truncate font-mono" title={from}>{from}</dd>
              </div>
            ) : null}
          </dl>

          <div className="flex flex-wrap gap-3 pt-2">
            <Button asChild>
              <Link to="/dashboard">
                <ArrowLeft className="size-4" /> Back to dashboard
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/">Home</Link>
            </Button>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
