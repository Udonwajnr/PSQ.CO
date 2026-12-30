"use client";

import { useEffect, useRef } from "react";

/** Replaces a form once it is done. Says plainly when this is a development copy that sends nothing. */
export function SentNotice({ title, delivery, children }) {
  const heading = useRef(null);
  useEffect(() => heading.current.focus(), []);
  return (
    <div className="border-t pt-6">
      <h2 ref={heading} tabIndex={-1} className="type-heading outline-none">
        {title}
      </h2>
      <div className="mt-3 flex max-w-prose flex-col gap-3">{children}</div>
      {delivery === "development" ? (
        <p className="mt-6 border-l-2 pl-3 text-sm text-muted-foreground">
          Development copy: no email was sent. The message is saved in the <code>.dev-mail</code> folder of
          this project.
        </p>
      ) : null}
    </div>
  );
}
