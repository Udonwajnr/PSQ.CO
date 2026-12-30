"use client";

import "./globals.css";
import { useEffect } from "react";

/** Last resort: replaces the root layout when the layout itself fails. */
export default function GlobalError({ error, retry }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en" data-surface="storefront">
      <body className="flex min-h-dvh flex-col items-start justify-center gap-6 page-gutter">
        <title>Something went wrong</title>
        <h1 className="type-title">The site didn’t load</h1>
        <p className="text-lg">Something failed on our side. Trying again usually fixes it.</p>
        <button
          type="button"
          onClick={() => retry()}
          className="bg-primary px-6 py-4 text-primary-foreground"
        >
          Try again
        </button>
      </body>
    </html>
  );
}
