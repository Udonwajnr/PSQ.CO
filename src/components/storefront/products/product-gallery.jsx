"use client";

import { useState, ViewTransition } from "react";
import { cn } from "cn";
import { GALLERY_SIZES, productPhoto } from "@/lib/transitions";
import { ProductImage } from "@/components/storefront/products/product-image";

export function ProductGallery({ slug, images }) {
  const [index, setIndex] = useState(0);
  const [origin, setOrigin] = useState(null);

  function magnify(event) {
    if (event.pointerType !== "mouse") return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 100;
    const y = ((event.clientY - box.top) / box.height) * 100;
    setOrigin(`${x}% ${y}%`);
  }

  return (
    <div className={cn("grid gap-3 md:gap-4", images.length > 1 && "lg:grid-cols-[1fr_22%]")}>
      <ViewTransition name={`product-${slug}`} share={productPhoto} default="none">
        <div
          className="relative isolate aspect-[4/5] cursor-zoom-in overflow-hidden bg-secondary"
          onPointerMove={magnify}
          onPointerLeave={() => setOrigin(null)}
        >
          {images.length === 0 ? <ProductImage /> : null}
          {images.map((image, position) => (
            <ProductImage
              key={image.url}
              image={image}
              alt={position === index ? image.alt : ""}
              aria-hidden={position !== index}
              preload={position === 0}
              sizes={GALLERY_SIZES}
              className={cn(
                "transition-[opacity,scale] duration-500 ease-settle motion-reduce:scale-100!",
                image.pale && "mix-blend-multiply",
                position !== index && "opacity-0",
              )}
              style={{ transformOrigin: origin ?? "center", scale: origin && position === index ? 1.8 : 1 }}
            />
          ))}
        </div>
      </ViewTransition>
      {images.length > 1 ? (
        <ul className="grid grid-cols-4 gap-3 md:gap-4 lg:flex lg:flex-col">
          {images.map((image, position) => (
            <li key={image.url} data-arrive="wipe">
              <button
                type="button"
                aria-label={`Show photo ${position + 1} of ${images.length}`}
                aria-pressed={position === index}
                onClick={() => setIndex(position)}
                className="relative block aspect-[9/10] w-full bg-muted opacity-60 transition-opacity hover:opacity-100 aria-pressed:opacity-100"
              >
                <ProductImage image={image} alt="" sizes="(min-width: 1024px) 12vw, 25vw" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
