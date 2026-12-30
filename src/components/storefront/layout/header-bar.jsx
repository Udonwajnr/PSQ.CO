"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Leaves when scrolling down and returns when scrolling up. The outer element
 * keeps the full height, so the page never shifts when the bar changes size.
 */
export function HeaderBar({ children }) {
  const [place, setPlace] = useState("top");
  const [hidden, setHidden] = useState(false);
  const lastY = useRef(0);

  useEffect(() => {
    function onScroll() {
      const y = Math.max(0, window.scrollY);
      const moved = y - lastY.current;
      setPlace(y > 160 ? "page" : "top");
      if (y <= 160) setHidden(false);
      else if (Math.abs(moved) > 6) setHidden(moved > 0);
      lastY.current = y;
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="h-14 md:h-36">
      <div
        data-place={place}
        data-hidden={hidden || undefined}
        className="site-bar group/header fixed inset-x-0 top-0 z-40 bg-background page-gutter transition-[translate] duration-500 ease-settle focus-within:translate-y-0 data-hidden:not-focus-within:-translate-y-full"
      >
        {children}
      </div>
    </header>
  );
}
