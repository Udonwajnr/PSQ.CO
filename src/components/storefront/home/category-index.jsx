"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import gsap from "gsap";

function followCursor(event) {
  if (event.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const list = event.currentTarget;
  const box = list.getBoundingClientRect();
  gsap.to(list, {
    "--follow-x": `${(event.clientX - box.left - box.width * 0.72) * 0.35}px`,
    "--follow-tilt": `${gsap.utils.clamp(-14, 14, 8 + event.movementX * 0.8)}deg`,
    duration: 0.8,
    ease: "power3.out",
    overwrite: true,
  });
}

/**
 * Rows with a thumbnail on phones and tablets. On large screens the photograph
 * of the row being pointed at follows the cursor, tilting with its speed;
 * keyboard focus shows the same photograph in place.
 */
export function CategoryIndex({ categories }) {
  return (
    <ul onPointerMove={followCursor} className="group/list [--follow-tilt:8deg] [--follow-x:0px]">
      {categories.map((category) => (
        <li key={category.slug} className="border-b">
          <Link
            href={`/shop/${category.slug}`}
            className="group relative flex items-center gap-4 py-3 transition-colors duration-300 lg:py-6 lg:group-hover/list:text-muted-foreground lg:hover:text-foreground! lg:focus-visible:text-foreground!"
          >
            <span className="relative aspect-[4/5] w-16 shrink-0 lg:pointer-events-none lg:absolute lg:top-1/2 lg:left-[72%] lg:z-10 lg:w-56 lg:[translate:calc(-50%+var(--follow-x))_-50%] lg:scale-90 lg:[rotate:var(--follow-tilt)] lg:opacity-0 lg:transition-[opacity,scale] lg:duration-500 lg:ease-settle lg:group-hover:scale-100 lg:group-hover:opacity-100 lg:group-focus-visible:scale-100 lg:group-focus-visible:opacity-100">
              {category.image ? (
                <Image
                  src={category.image.url}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 224px, 64px"
                  className="object-cover"
                />
              ) : null}
            </span>
            <span className="flex items-start gap-1.5 type-title">
              {category.name}
              <span className="text-xs font-normal tracking-normal">
                <span aria-hidden="true">[{String(category.count).padStart(3, "0")}]</span>
                <span className="sr-only">, {category.count} pieces</span>
              </span>
            </span>
            <ArrowRightIcon
              aria-hidden="true"
              strokeWidth={1}
              className="ml-auto size-8 transition-[rotate] duration-300 ease-settle group-hover:-rotate-45 group-focus-visible:-rotate-45 lg:size-10"
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}
