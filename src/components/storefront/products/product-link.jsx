"use client";

import { getImageProps } from "next/image";
import Link from "next/link";
import { preload } from "react-dom";
import { GALLERY_SIZES, markOpening, OPEN_PRODUCT } from "@/lib/transitions";

/** Opens a product page. The large photograph starts loading as soon as someone aims at the link. */
export function ProductLink({ product: { slug, images }, ...props }) {
  function prepare() {
    if (!images[0]) return;
    const { props: image } = getImageProps({ src: images[0].url, alt: "", fill: true, sizes: GALLERY_SIZES });
    preload(image.src, { as: "image", imageSrcSet: image.srcSet, imageSizes: image.sizes });
  }
  return (
    <Link
      {...props}
      href={`/products/${slug}`}
      prefetch={true}
      transitionTypes={[OPEN_PRODUCT]}
      onPointerEnter={prepare}
      onTouchStart={prepare}
      onFocus={prepare}
      onNavigate={() => markOpening(slug)}
    />
  );
}
