import { createFileRoute, Link } from "@tanstack/react-router";
import { UploadCloud } from "lucide-react";

export const Route = createFileRoute("/_authenticated/raman/uploads")({
  head: () => ({ meta: [{ title: "Raman Uploads — Anusandhan" }] }),
  component: UploadsPage,
});

function UploadsPage() {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border/60 bg-card p-5">
        <div className="flex items-center gap-2 mb-1">
          <UploadCloud className="size-4 text-primary" />
          <h2 className="text-lg font-semibold">Your uploads</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          PDFs, notes, and scanned pages Raman can reference. Central library lands in the next Raman turn.
          For now, upload from inside the Tutor.
        </p>
        <div className="mt-3">
          <Link to="/raman/tutor" className="text-sm text-primary hover:underline">Open Tutor →</Link>
        </div>
      </div>
    </div>
  );
}
