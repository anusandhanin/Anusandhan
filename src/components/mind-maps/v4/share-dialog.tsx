/**
 * Mind Maps V4 — Share dialog.
 *
 * Copy-link, permission picker, snapshot export, and a hidden comments
 * flag toggle. Uses the scaffolding from `share.ts`; a future collab
 * layer will replace the `onIssueLink` callback with a real server call.
 */

import { useState } from "react";
import { Check, Copy, Download, Link as LinkIcon, MessagesSquare } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  COMMENTS_FLAG,
  buildShareUrl,
  newShareLink,
  type SharePermission,
  type ShareLink,
} from "@/lib/mind-maps/v4/share";

interface ShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mapId: string;
  mapTitle: string;
  onIssueLink?: (link: ShareLink) => void;
  onExportSnapshot: () => void;
}

export function ShareDialog({
  open,
  onOpenChange,
  mapId,
  mapTitle,
  onIssueLink,
  onExportSnapshot,
}: ShareDialogProps) {
  const [permission, setPermission] = useState<SharePermission>("view");
  const [link, setLink] = useState<ShareLink | null>(null);
  const [copied, setCopied] = useState(false);
  const [commentsOn, setCommentsOn] = useState(false);

  const url = link
    ? buildShareUrl(typeof window !== "undefined" ? window.location.origin : "https://app", mapId, link)
    : "";

  const issue = () => {
    const next = newShareLink(mapId, permission, mapTitle);
    setLink(next);
    onIssueLink?.(next);
  };

  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* ignore */
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Share this mind map</DialogTitle>
          <DialogDescription>
            Anyone with the link can open a read-only view. Live collaboration is coming soon.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="perm">Permission</Label>
            <Select value={permission} onValueChange={(v) => setPermission(v as SharePermission)}>
              <SelectTrigger id="perm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="view">Can view</SelectItem>
                <SelectItem value="comment" disabled={!COMMENTS_FLAG}>
                  Can comment {COMMENTS_FLAG ? "" : "· coming soon"}
                </SelectItem>
                <SelectItem value="edit" disabled>
                  Can edit · coming soon
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="url">Share link</Label>
            <div className="flex items-center gap-2">
              <div className="flex flex-1 items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs font-mono text-foreground/80">
                <LinkIcon className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="truncate">{url || "Generate a link to start sharing"}</span>
              </div>
              {url ? (
                <Button size="sm" variant="secondary" onClick={copy} className="gap-1.5">
                  {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                  {copied ? "Copied" : "Copy"}
                </Button>
              ) : (
                <Button size="sm" onClick={issue}>
                  Create link
                </Button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/30 p-3">
            <div className="flex items-start gap-2">
              <MessagesSquare className="mt-0.5 size-4 text-muted-foreground" />
              <div>
                <div className="text-sm font-medium">Comment anchors</div>
                <div className="text-xs text-muted-foreground">
                  {COMMENTS_FLAG
                    ? "Reviewers can drop pins anywhere on the canvas"
                    : "Available once collaboration ships"}
                </div>
              </div>
            </div>
            <Switch checked={commentsOn} onCheckedChange={setCommentsOn} disabled={!COMMENTS_FLAG} />
          </div>
        </div>

        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
          <Button variant="outline" onClick={onExportSnapshot} className="gap-1.5">
            <Download className="size-3.5" />
            Export snapshot
          </Button>
          <Button onClick={() => onOpenChange(false)}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
