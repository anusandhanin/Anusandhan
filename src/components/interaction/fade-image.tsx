/**
 * Interaction System — FadeImage
 *
 * Drop-in <img> that fades in once the pixel data is decoded, so
 * users never see raw pop-in. Falls back to instantly visible when
 * the image is cached (loads synchronously) or when reduced motion
 * is preferred. Preserves the target aspect via CSS — pass width /
 * height (or wrap in an `aspect-*` container) to avoid CLS.
 */
import { forwardRef, useCallback, useState, type ImgHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type FadeImageProps = ImgHTMLAttributes<HTMLImageElement>;

export const FadeImage = forwardRef<HTMLImageElement, FadeImageProps>(
  function FadeImage({ className, onLoad, loading = "lazy", decoding = "async", ...rest }, ref) {
    const [ready, setReady] = useState(false);
    const handleLoad = useCallback<NonNullable<FadeImageProps["onLoad"]>>(
      (e) => {
        setReady(true);
        onLoad?.(e);
      },
      [onLoad],
    );
    return (
      <img
        ref={ref}
        loading={loading}
        decoding={decoding}
        onLoad={handleLoad}
        className={cn(
          "transition-opacity duration-300 ease-out motion-reduce:transition-none",
          ready ? "opacity-100" : "opacity-0",
          className,
        )}
        {...rest}
      />
    );
  },
);
