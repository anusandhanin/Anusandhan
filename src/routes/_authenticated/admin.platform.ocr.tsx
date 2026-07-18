import { createFileRoute } from "@tanstack/react-router";
import { ComingSoonPanel } from "@/components/admin/coming-soon";

export const Route = createFileRoute("/_authenticated/admin/platform/ocr")({
  head: () => ({ meta: [{ title: "OCR — Admin" }, { name: "robots", content: "noindex" }] }),
  component: () => <ComingSoonPanel title="OCR" crossLink={{ href: "/admin/content/ocr", label: "Open OCR queue in Content" }} />,
});
