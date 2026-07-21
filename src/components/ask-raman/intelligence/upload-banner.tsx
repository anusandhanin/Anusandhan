import { memo } from "react";
import { Paperclip, X } from "lucide-react";

export type UploadBannerProps = {
  files: { name: string; type: string }[];
  onRemove?: (index: number) => void;
  onManage?: () => void;
};

function UploadBannerImpl({ files, onRemove, onManage }: UploadBannerProps) {
  if (!files.length) return null;
  const pdfs = files.filter((f) => /pdf/i.test(f.type)).length;
  const images = files.filter((f) => /image/i.test(f.type)).length;
  const others = files.length - pdfs - images;
  const summary = [
    pdfs && `${pdfs} PDF${pdfs === 1 ? "" : "s"}`,
    images && `${images} image${images === 1 ? "" : "s"}`,
    others && `${others} file${others === 1 ? "" : "s"}`,
  ].filter(Boolean).join(" · ");

  return (
    <div className="mb-3 rounded-2xl border border-border/60 bg-card/60 px-3 py-2 flex items-center gap-2 text-[12.5px]" aria-label="Attached material">
      <Paperclip className="size-3.5 text-muted-foreground" />
      <span className="text-muted-foreground">Using</span>
      <span className="font-medium text-foreground">{summary}</span>
      <div className="ml-2 flex flex-wrap gap-1 min-w-0">
        {files.slice(0, 4).map((f, i) => (
          <span key={`${f.name}-${i}`} className="inline-flex items-center gap-1 text-[11.5px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground max-w-[200px]">
            <span className="truncate">{f.name}</span>
            {onRemove && (
              <button onClick={() => onRemove(i)} aria-label={`Remove ${f.name}`} className="hover:text-foreground">
                <X className="size-3" />
              </button>
            )}
          </span>
        ))}
        {files.length > 4 && <span className="text-[11px] text-muted-foreground">+{files.length - 4} more</span>}
      </div>
      {onManage && (
        <button onClick={onManage} className="ml-auto text-[11.5px] text-brand hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 rounded">
          Manage
        </button>
      )}
    </div>
  );
}
export const UploadBanner = memo(UploadBannerImpl);
