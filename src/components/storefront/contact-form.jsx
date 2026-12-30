"use client";

import { useRef, useState } from "react";
import { cn } from "cn";
import { emailProblem } from "@/lib/validate-email";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { lineControl } from "@/components/storefront/line-control";

const checks = {
  name: (value) => (value.trim() ? null : "Enter your name."),
  email: emailProblem,
  message: (value) => (value.trim() ? null : "Write a message."),
};

/** Validation only. Messages are not delivered anywhere in this phase, and the form says so. */
export function ContactForm() {
  const form = useRef(null);
  const [problems, setProblems] = useState({});
  const [checked, setChecked] = useState(false);

  function onSubmit(event) {
    event.preventDefault();
    const data = new FormData(form.current);
    const found = Object.fromEntries(
      Object.entries(checks)
        .map(([name, check]) => [name, check(String(data.get(name)))])
        .filter(([, problem]) => problem),
    );
    setProblems(found);
    const [first] = Object.keys(found);
    setChecked(!first);
    if (first) form.current.elements[first].focus();
  }

  const control = (name) => ({
    id: `contact-${name}`,
    name,
    "aria-invalid": problems[name] ? true : undefined,
    "aria-describedby": problems[name] ? `contact-${name}-problem` : undefined,
    onChange: () => {
      setProblems((current) => ({ ...current, [name]: undefined }));
      setChecked(false);
    },
  });

  return (
    <form ref={form} noValidate onSubmit={onSubmit}>
      <FieldGroup>
        <ContactField name="name" label="Name" problem={problems.name}>
          <Input {...control("name")} autoComplete="name" className={cn(lineControl, "md:text-base")} />
        </ContactField>
        <ContactField name="email" label="Email address" problem={problems.email}>
          <Input
            {...control("email")}
            type="email"
            autoComplete="email"
            className={cn(lineControl, "md:text-base")}
          />
        </ContactField>
        <ContactField name="message" label="Message" problem={problems.message}>
          <Textarea {...control("message")} className={cn(lineControl, "h-auto min-h-32 md:text-base")} />
        </ContactField>
      </FieldGroup>
      <Button type="submit" size="xl" className="mt-8 w-full sm:w-auto">
        Send message
      </Button>
      <p role="status" className="mt-4 min-h-12 max-w-prose text-sm text-muted-foreground">
        {checked
          ? "Everything is filled in, but this form isn’t connected yet, so your message was not sent."
          : null}
      </p>
    </form>
  );
}

function ContactField({ name, label, problem, children }) {
  return (
    <Field data-invalid={problem ? true : undefined}>
      <FieldLabel htmlFor={`contact-${name}`}>{label}</FieldLabel>
      {children}
      {problem ? <FieldError id={`contact-${name}-problem`}>{problem}</FieldError> : null}
    </Field>
  );
}
