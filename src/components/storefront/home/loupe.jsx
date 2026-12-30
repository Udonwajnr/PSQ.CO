"use client";

import { useState } from "react";
import Image from "next/image";

const ZOOM = 2.4;
const SIZE = 184;

/**
 * A jeweller's loupe over a photograph: a round glass follows the mouse and shows the piece enlarged.
 * An extra for people with a mouse. The large picture is only fetched when the glass is first used.
 */
export function Loupe({ src, children, className }) {
  const [used, setUsed] = useState(false);

  function follow(event) {
    if (event.pointerType !== "mouse") return;
    const frame = event.currentTarget;
    const box = frame.getBoundingClientRect();
    frame.style.setProperty("--x", `${event.clientX - box.left}px`);
    frame.style.setProperty("--y", `${event.clientY - box.top}px`);
    if (!used) setUsed(true);
  }

  return (
    <span
      onPointerMove={follow}
      className={className}
      style={{ "--zoom": ZOOM, "--glass": `${SIZE}px`, containerType: "size" }}
    >
      {children}
      {used ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-(--y) left-(--x) size-(--glass) -translate-1/2 scale-50 overflow-hidden rounded-full bg-background opacity-0 shadow-[0_0_0_1px_var(--ink),0_18px_40px_-12px_rgb(0_0_0/0.45)] transition-[opacity,scale] duration-300 ease-settle group-hover:scale-100 group-hover:opacity-100"
        >
          <span className="absolute top-[calc(var(--glass)/2-var(--y)*var(--zoom))] left-[calc(var(--glass)/2-var(--x)*var(--zoom))] h-[calc(100cqh*var(--zoom))] w-[calc(100cqw*var(--zoom))]">
            <Image src={src} alt="" fill sizes="1100px" loading="eager" className="object-cover" />
          </span>
        </span>
      ) : null}
    </span>
  );
}
