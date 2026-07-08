import { createFileRoute, Link } from "@tanstack/react-router";
import { History, Search } from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/_authenticated/raman/history")({
  head: () => ({ meta: [{ title: "Raman History — Anusandhan" }] }),
  component: HistoryPage,
});

function HistoryPage() {
  const [q, setQ] = useState("");
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border/60 bg-card p-5">
        <div className="flex items-center gap-2 mb-1">
          <History className="size-4 text-primary" />
          <h2 className="text-lg font-semibold">Conversation history</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Every chat with Raman, searchable and resumable. Full implementation lands in the next Raman turn.
        </p>
      </div>
      <div className="rounded-2xl border border-dashed border-border/60 p-8 text-center">
        <div className="mx-auto mb-3 inline-flex size-12 items-center justify-center rounded-full bg-muted">
          <Search className="size-5 text-muted-foreground" />
        </div>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search coming soon — for now, open the Tutor to see your recent chats"
          className="w-full max-w-md rounded-lg border border-border bg-background px-3 py-2 text-sm"
        />
        <div className="mt-4">
          <Link to="/raman/tutor" className="text-sm text-primary hover:underline">Open Tutor →</Link>
        </div>
      </div>
    </div>
  );
}
