import Image from "next/image";
import { cn } from "cn";

/** A product photograph, or a quiet stand-in when a product has none yet. Fills its positioned parent. */
export function ProductImage({ image, alt, className, ...props }) {
  if (!image) {
    return (
      <span className="absolute inset-0 grid place-items-center bg-secondary p-2 text-center text-sm text-muted-foreground lowercase">
        Photo to follow
      </span>
    );
  }
  return (
    <Image src={image.url} alt={alt ?? image.alt} fill className={cn("object-cover", className)} {...props} />
  );
}
