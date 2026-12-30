"use client";

import { useRef, useState } from "react";
import { ArrowRightIcon } from "lucide-react";
import { cn } from "cn";
import { emailProblem } from "@/lib/validate-email";
import { Input } from "@/components/ui/input";
import { lineControl } from "@/components/storefront/line-control";

/** Validation only. No mailing list is connected in this phase, and the message says so. */
export function NewsletterForm() {
  const input = useRef(null);
  const [problem, setProblem] = useState(null);
  const [checked, setChecked] = useState(false);

  function onSubmit(event) {
    event.preventDefault();
    const found = emailProblem(input.current.value);
    setProblem(found);
    setChecked(!found);
    if (found) input.current.focus();
  }

  return (
    <form noValidate onSubmit={onSubmit} className="mt-6">
      <label htmlFor="newsletter-email" className="sr-only">
        Email address
      </label>
      <div className="relative">
        <Input
          ref={input}
          id="newsletter-email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          aria-invalid={problem ? true : undefined}
          aria-describedby="newsletter-message"
          className={cn(lineControl, "pr-32 md:text-base")}
          onChange={() => {
            setProblem(null);
            setChecked(false);
          }}
        />
        <button
          type="submit"
          className="group/send absolute inset-y-0 right-0 inline-flex items-center gap-2 lowercase underline-offset-4 hover:underline"
        >
          Subscribe
          <ArrowRightIcon
            aria-hidden="true"
            strokeWidth={1.25}
            className="size-5 transition-[translate] duration-300 ease-settle group-hover/send:translate-x-1"
          />
        </button>
      </div>
      <p
        id="newsletter-message"
        role="status"
        className={cn("mt-3 min-h-10 text-sm", problem ? "text-destructive" : "text-muted-foreground")}
      >
        {problem ??
          (checked
            ? "That address looks right. Sign-up isn’t open yet, so you haven’t been subscribed."
            : null)}
      </p>
    </form>
  );
}
