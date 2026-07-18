// Camera capture modal — uses getUserMedia on desktop (webcam) and, on
// mobile, the browser opens the rear camera automatically because the
// underlying MediaStream constraints request `facingMode: environment`.
// If getUserMedia is unavailable we fall back to a hidden
// `<input type=file capture=environment>` handled by the parent.
import { useEffect, useRef, useState } from "react";
import { Camera, RefreshCcw, X, Check, Loader2 } from "lucide-react";

type Props = {
  open: boolean;
  onClose: () => void;
  onCapture: (file: File) => void;
};

export function CameraCapture({ open, onClose, onCapture }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [state, setState] = useState<"init" | "live" | "review" | "denied">("init");
  const [error, setError] = useState<string | null>(null);
  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);
  const [snapshotBlob, setSnapshotBlob] = useState<Blob | null>(null);
  const [facing, setFacing] = useState<"environment" | "user">("environment");

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setState("init");
    setError(null);
    setSnapshotUrl(null);
    setSnapshotBlob(null);
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("Camera isn't available on this device.");
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1440 } },
          audio: false,
        });
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setState("live");
      } catch (e: any) {
        if (cancelled) return;
        setError(e?.message ?? "Couldn't access the camera.");
        setState("denied");
      }
    })();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      if (snapshotUrl) URL.revokeObjectURL(snapshotUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, facing]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const snap = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      setSnapshotUrl(url);
      setSnapshotBlob(blob);
      setState("review");
      streamRef.current?.getTracks().forEach((t) => t.stop());
    }, "image/jpeg", 0.92);
  };

  const retake = () => {
    if (snapshotUrl) URL.revokeObjectURL(snapshotUrl);
    setSnapshotUrl(null);
    setSnapshotBlob(null);
    setState("init");
    // trigger effect
    setFacing((f) => f);
  };

  const use = () => {
    if (!snapshotBlob) return;
    const file = new File([snapshotBlob], `ask-raman-${Date.now()}.jpg`, { type: "image/jpeg" });
    onCapture(file);
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Take a photo"
      className="fixed inset-0 z-50 bg-black/80 grid place-items-center p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="w-full max-w-2xl bg-card rounded-2xl overflow-hidden border border-border shadow-2xl">
        <header className="flex items-center justify-between px-4 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <Camera className="size-4 text-brand" />
            <h2 className="font-semibold text-sm">Take a photo</h2>
          </div>
          <button onClick={onClose} className="size-8 grid place-items-center rounded-full hover:bg-muted" aria-label="Close camera">
            <X className="size-4" />
          </button>
        </header>

        <div className="relative bg-black aspect-video">
          {state === "init" && (
            <div className="absolute inset-0 grid place-items-center text-white/80">
              <Loader2 className="size-6 animate-spin" />
            </div>
          )}
          {state === "denied" && (
            <div className="absolute inset-0 grid place-items-center p-6 text-center text-white">
              <div>
                <p className="text-sm font-semibold mb-2">Camera unavailable</p>
                <p className="text-xs text-white/70 mb-3">{error}</p>
                <button onClick={onClose} className="px-3 py-1.5 rounded-lg bg-white text-black text-xs font-semibold">Close</button>
              </div>
            </div>
          )}
          <video
            ref={videoRef}
            playsInline
            muted
            className={`w-full h-full object-cover ${state === "live" ? "" : "opacity-0"}`}
            aria-label="Camera preview"
          />
          {state === "review" && snapshotUrl && (
            <img src={snapshotUrl} alt="Captured question" className="absolute inset-0 w-full h-full object-contain bg-black" />
          )}
        </div>

        <footer className="flex items-center justify-between gap-2 p-3 border-t border-border">
          {state === "live" && (
            <>
              <button
                onClick={() => setFacing((f) => (f === "environment" ? "user" : "environment"))}
                className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg hover:bg-muted"
                aria-label="Switch camera"
              >
                <RefreshCcw className="size-3.5" /> Switch
              </button>
              <button
                onClick={snap}
                className="size-14 rounded-full bg-white ring-4 ring-white/20 grid place-items-center hover:scale-105 transition"
                aria-label="Capture photo"
              >
                <span className="size-11 rounded-full bg-brand grid place-items-center text-brand-foreground">
                  <Camera className="size-5" />
                </span>
              </button>
              <div className="w-16" />
            </>
          )}
          {state === "review" && (
            <>
              <button onClick={retake} className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg hover:bg-muted">
                <RefreshCcw className="size-3.5" /> Retake
              </button>
              <button
                onClick={use}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand text-brand-foreground text-sm font-semibold"
              >
                <Check className="size-4" /> Use photo
              </button>
              <div className="w-16" />
            </>
          )}
        </footer>
      </div>
    </div>
  );
}
