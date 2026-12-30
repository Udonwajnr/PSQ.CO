import { Photo } from "@/components/storefront/motion/photo";

export function Figure({ src, alt, caption }) {
  return (
    <figure>
      <Photo
        src={src}
        alt={alt}
        sizes="(min-width: 768px) 56vw, 100vw"
        parallax
        wipe
        className="aspect-[4/3]"
      />
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
