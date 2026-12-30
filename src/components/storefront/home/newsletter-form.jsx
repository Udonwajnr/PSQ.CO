"use client";

import { useRef, useState } from "react";
import { ArrowRightIcon } from "lucide-react";
import { cn } from "cn";
import { sendJson } from "@/lib/api";
import { emailProblem } from "@/lib/validate-email";
import { Input } from "@/components/ui/input";
import { lineControl } from "@/components/storefront/line-control";
import { Trap } from "@/components/storefront/trap";

/** Adds the address to the store's own list, which staff see in the admin. */
export function NewsletterForm() {
  const input = useRef(null);
  const [problem, setProblem] = useState(null);
  const [state, setState] = useState("ready");

  async function onSubmit(event) {
    event.preventDefault();
    if (state === "sending") return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const found = emailProblem(values.email);
    setProblem(found);
    if (found) return input.current.focus();
    setState("sending");
    try {
      await sendJson("/api/newsletter", { body: values });
      input.current.value = "";
      setState("done");
    } catch (error) {
      setProblem(error.fields?.email ?? error.message);
      setState("ready");
    }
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
            setState("ready");
          }}
        />
        <button
          type="submit"
          aria-disabled={state === "sending" || undefined}
          className="group/send absolute inset-y-0 right-0 inline-flex items-center gap-2 lowercase underline-offset-4 hover:underline"
        >
          {state === "sending" ? "One moment…" : "Subscribe"}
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
        {problem ?? (state === "done" ? "Thank you. You’re on the list." : null)}
      </p>
      <Trap />
    </form>
  );
}
