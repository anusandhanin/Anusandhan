import { createFileRoute } from "@tanstack/react-router";
import { ComingSoonPanel } from "@/components/admin/coming-soon";

export const Route = createFileRoute("/_authenticated/admin/users/invitations")({
  head: () => ({ meta: [{ title: "Invitations — Admin" }, { name: "robots", content: "noindex" }] }),
  component: () => <ComingSoonPanel title="Invitations" description="Invite tokens and pending onboards will land here." />,
});
