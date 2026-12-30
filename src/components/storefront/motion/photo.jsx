import Image from "next/image";
import { cn } from "cn";

/** A cropped photograph. The frame takes its shape from `className`, e.g. aspect-[4/5]. */
export function Photo({
  src,
  alt,
  sizes,
  className,
  imageClassName,
  parallax = false,
  wipe = false,
  ...props
}) {
  return (
    <div className={cn("relative overflow-hidden", className)} data-motion={wipe ? "wipe" : undefined}>
      {/* Parallax travels 6% each way, so the image is that much taller than its frame. */}
      <div
        className={parallax ? "absolute inset-x-0 -inset-y-[7%]" : "absolute inset-0"}
        data-parallax={parallax || undefined}
      >
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          className={cn("object-cover", imageClassName)}
          {...props}
        />
      </div>
    </div>
  );
}
