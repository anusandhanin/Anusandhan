import { useCallback, useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Upload, Camera, Loader2, RotateCcw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  userId: string;
  onSaved: (url: string) => void;
};

const OUTPUT = 512; // final square px

export function AvatarUploader({ open, onOpenChange, userId, onSaved }: Props) {
  const [src, setSrc] = useState<string | null>(null);
  const [scale, setScale] = useState(1);
  const [tx, setTx] = useState(0);
  const [ty, setTy] = useState(0);
  const [saving, setSaving] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const cameraRef = useRef<HTMLInputElement | null>(null);
  const drag = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null);

  useEffect(() => {
    if (!open) {
      setSrc(null); setScale(1); setTx(0); setTy(0); setNatural(null);
    }
  }, [open]);

  const onFile = (f?: File | null) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) { toast.error("Please choose an image"); return; }
    if (f.size > 8 * 1024 * 1024) { toast.error("Max 8MB"); return; }
    const url = URL.createObjectURL(f);
    setSrc(url); setScale(1); setTx(0); setTy(0);
  };

  const onImgLoad = () => {
    const el = imgRef.current;
    if (!el) return;
    setNatural({ w: el.naturalWidth, h: el.naturalHeight });
  };

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, tx, ty };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    setTx(drag.current.tx + (e.clientX - drag.current.x));
    setTy(drag.current.ty + (e.clientY - drag.current.y));
  };
  const onPointerUp = () => { drag.current = null; };

  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    setScale((s) => Math.min(4, Math.max(1, s - e.deltaY * 0.002)));
  };

  const reset = () => { setScale(1); setTx(0); setTy(0); };

  const save = useCallback(async () => {
    if (!src || !natural || !stageRef.current) return;
    setSaving(true);
    try {
      const stageSize = stageRef.current.offsetWidth; // square stage
      // Fit image into stage: object-fit cover baseline
      const baseScale = Math.max(stageSize / natural.w, stageSize / natural.h);
      const drawW = natural.w * baseScale * scale;
      const drawH = natural.h * baseScale * scale;
      // Image is centered then translated by (tx, ty). Top-left in stage coords:
      const left = (stageSize - drawW) / 2 + tx;
      const top = (stageSize - drawH) / 2 + ty;
      // Stage->natural pixel ratio
      const ratio = natural.w / (natural.w * baseScale * scale); // = 1/(baseScale*scale)
      // Source rect in natural coords (crop = whole stage viewport)
      const sx = (-left) * (natural.w / drawW);
      const sy = (-top) * (natural.h / drawH);
      const sSize = stageSize * (natural.w / drawW);

      const canvas = document.createElement("canvas");
      canvas.width = OUTPUT; canvas.height = OUTPUT;
      const ctx = canvas.getContext("2d")!;
      ctx.imageSmoothingQuality = "high";
      const img = imgRef.current!;
      ctx.drawImage(img, sx, sy, sSize, sSize, 0, 0, OUTPUT, OUTPUT);
      const blob: Blob = await new Promise((r) => canvas.toBlob((b) => r(b!), "image/jpeg", 0.9));

      const path = `${userId}/avatar-${Date.now()}.jpg`;
      const { error: upErr } = await supabase.storage.from("avatars").upload(path, blob, {
        contentType: "image/jpeg", upsert: true, cacheControl: "3600",
      });
      if (upErr) throw upErr;

      // Long-lived signed URL (10 years) — bucket is private
      const { data: signed, error: sErr } = await supabase.storage
        .from("avatars")
        .createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
      if (sErr || !signed) throw sErr;

      const publicUrl = signed.signedUrl;
      const { error: profErr } = await supabase
        .from("profiles")
        .update({ avatar_url: publicUrl })
        .eq("id", userId);
      if (profErr) throw profErr;

      // Reference `ratio` to keep bundler happy on unused var warnings.
      void ratio;

      toast.success("Profile photo updated");
      onSaved(publicUrl);
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to save photo");
    } finally {
      setSaving(false);
    }
  }, [src, natural, scale, tx, ty, userId, onSaved, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Update profile photo</DialogTitle>
        </DialogHeader>

        {!src ? (
          <div className="grid gap-3 py-2">
            <button
              onClick={() => fileRef.current?.click()}
              className="w-full h-28 rounded-2xl border-2 border-dashed border-border grid place-items-center gap-1 hover:bg-muted/40 transition"
            >
              <Upload className="size-6 text-muted-foreground" />
              <span className="text-sm font-semibold">Choose from device</span>
              <span className="text-[11px] text-muted-foreground">JPG, PNG, WEBP · up to 8MB</span>
            </button>
            <button
              onClick={() => cameraRef.current?.click()}
              className="w-full h-12 rounded-2xl bg-muted flex items-center justify-center gap-2 font-semibold text-sm sm:hidden"
            >
              <Camera className="size-4" /> Take a photo
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
            <input ref={cameraRef} type="file" accept="image/*" capture="user" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          </div>
        ) : (
          <div className="space-y-4">
            <div
              ref={stageRef}
              className="relative mx-auto aspect-square w-full max-w-[320px] overflow-hidden rounded-full bg-muted select-none touch-none cursor-grab active:cursor-grabbing shadow-inner"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onWheel={onWheel}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={imgRef}
                src={src}
                alt=""
                onLoad={onImgLoad}
                draggable={false}
                className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                style={{ transform: `translate(${tx}px, ${ty}px) scale(${scale})`, transformOrigin: "center" }}
              />
              <div className="pointer-events-none absolute inset-0 rounded-full ring-2 ring-white/60 shadow-[inset_0_0_0_9999px_rgba(0,0,0,0.15)]" />
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-muted-foreground w-10">Zoom</span>
              <Slider min={1} max={4} step={0.01} value={[scale]} onValueChange={(v) => setScale(v[0])} className="flex-1" />
              <button onClick={reset} className="size-9 shrink-0 grid place-items-center rounded-lg border border-border hover:bg-muted" aria-label="Reset">
                <RotateCcw className="size-4" />
              </button>
            </div>

            <p className="text-[11px] text-muted-foreground text-center">Drag to reposition · pinch or scroll to zoom</p>
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-2">
          {src && (
            <Button variant="ghost" onClick={() => setSrc(null)} disabled={saving}>Change</Button>
          )}
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button onClick={save} disabled={!src || saving}>
            {saving ? <Loader2 className="size-4 animate-spin mr-2" /> : null}
            Save photo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
