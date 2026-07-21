// Compact response footer under every Raman answer: Copy · Share · Bookmark
// · Regenerate · Continue · Thumbs Up / Down. Icon-only with visible focus,
// aria-labels, and lightweight optimistic feedback (no toasts required).
import { memo, useState } from "react";
import {
  Copy, Share2, Bookmark, BookmarkCheck, RefreshCcw, MessageSquarePlus,
  ThumbsUp, ThumbsDown, Check,
} from "lucide-react";

export type MessageFooterProps = {
  answer: string;
  question?: string;
  bookmarked?: boolean;
  reaction?: "up" | "down" | null;
  onCopy?: () => void;
  onShare?: () => void;
  onBookmark?: () => void;
  onRegenerate?: () => void;
  onContinue?: () => void;
  onReact?: (r: "up" | "down") => void;
};

function Btn({
  label, active, onClick, children,
}: { label: string; active?: boolean; onClick?: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`size-8 grid place-items-center rounded-lg transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 ${
        active
          ? "bg-brand-soft text-brand"
          : "text-muted-foreground hover:bg-muted hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function MessageFooterImpl(props: MessageFooterProps) {
  const { answer, question, bookmarked, reaction, onBookmark, onRegenerate, onContinue, onReact } = props;
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(answer);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* ignore */ }
    props.onCopy?.();
  };

  const share = async () => {
    const title = question?.slice(0, 80) || "Ask Raman";
    if (typeof navigator !== "undefined" && (navigator as any).share) {
      try {
        await (navigator as any).share({ title, text: answer });
        setShared(true);
        setTimeout(() => setShared(false), 1500);
      } catch { /* dismissed */ }
    } else {
      try {
        await navigator.clipboard.writeText(`${title}\n\n${answer}`);
        setShared(true);
        setTimeout(() => setShared(false), 1500);
      } catch { /* ignore */ }
    }
    props.onShare?.();
  };

  return (
    <div
      role="toolbar"
      aria-label="Response actions"
      className="mt-3 flex items-center gap-0.5 text-muted-foreground"
    >
      <Btn label={copied ? "Copied" : "Copy answer"} onClick={copy}>
        {copied ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" strokeWidth={1.75} />}
      </Btn>
      <Btn label={shared ? "Shared" : "Share"} onClick={share}>
        {shared ? <Check className="size-3.5 text-emerald-600" /> : <Share2 className="size-3.5" strokeWidth={1.75} />}
      </Btn>
      <Btn label={bookmarked ? "Bookmarked" : "Bookmark"} active={bookmarked} onClick={onBookmark}>
        {bookmarked ? <BookmarkCheck className="size-3.5" /> : <Bookmark className="size-3.5" strokeWidth={1.75} />}
      </Btn>
      <span className="w-px h-4 bg-border/70 mx-1" aria-hidden />
      <Btn label="Regenerate" onClick={onRegenerate}>
        <RefreshCcw className="size-3.5" strokeWidth={1.75} />
      </Btn>
      <Btn label="Continue in a new question" onClick={onContinue}>
        <MessageSquarePlus className="size-3.5" strokeWidth={1.75} />
      </Btn>
      <span className="w-px h-4 bg-border/70 mx-1" aria-hidden />
      <Btn label="Helpful" active={reaction === "up"} onClick={() => onReact?.("up")}>
        <ThumbsUp className="size-3.5" strokeWidth={1.75} />
      </Btn>
      <Btn label="Not helpful" active={reaction === "down"} onClick={() => onReact?.("down")}>
        <ThumbsDown className="size-3.5" strokeWidth={1.75} />
      </Btn>
    </div>
  );
}

export const MessageFooter = memo(MessageFooterImpl);
