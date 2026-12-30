"use client";

import { useEffect, useSyncExternalStore } from "react";

/** "Saved", in the corner, after something worked. Problems are shown where they happen instead. */
let current = null;
let count = 0;
const listeners = new Set();
export function announce(text) {
  current = text === null ? null : { id: ++count, text };
  listeners.forEach((listener) => listener());
}
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function AdminNotice() {
  const notice = useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => announce(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-4 z-60 flex justify-end">
      {notice ? (
        <p
          key={notice.id}
          className="animate-in rounded-lg bg-foreground px-4 py-3 text-sm text-background shadow-lg duration-200 fade-in slide-in-from-bottom-2"
        >
          {notice.text}
        </p>
      ) : null}
    </div>
  );
}
