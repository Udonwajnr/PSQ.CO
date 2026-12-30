"use client";

import { useState } from "react";
import { cn } from "cn";
import { useForm } from "@/hooks/use-form";
import { sendJson } from "@/lib/api";
import { emailProblem, required } from "@/lib/form-checks";
import { FormFailure, TextField } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { Trap } from "@/components/storefront/trap";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { lineControl } from "@/components/storefront/line-control";

const checks = {
  name: required("Enter your name."),
  email: emailProblem,
  message: required("Write a message."),
};

/** The message goes to the inbox in the admin. */
export function ContactForm() {
  const [sent, setSent] = useState(false);
  const { formProps, field, failure, pending } = useForm({
    id: "contact",
    checks,
    submit: async (values) => {
      await sendJson("/api/contact", { body: values });
      setSent(true);
    },
  });

  if (sent) {
    return (
      <div role="status" className="border-t border-foreground pt-6">
        <h2 className="type-heading text-2xl">We have your message</h2>
        <p className="mt-3 max-w-prose">We’ll answer by email, at the address you gave.</p>
      </div>
    );
  }
  const { problem, id, ...message } = field("message");
  return (
    <form {...formProps}>
      <FieldGroup>
        <TextField {...field("name")} label="Name" autoComplete="name" maxLength={100} />
        <TextField {...field("email")} label="Email address" type="email" autoComplete="email" />
        <Field data-invalid={problem ? true : undefined}>
          <FieldLabel htmlFor={id}>Message</FieldLabel>
          <Textarea
            id={id}
            {...message}
            maxLength={4000}
            aria-invalid={problem ? true : undefined}
            aria-describedby={problem ? `${id}-problem` : undefined}
            className={cn(lineControl, "h-auto min-h-32 md:text-base")}
          />
          {problem ? <FieldError id={`${id}-problem`}>{problem}</FieldError> : null}
        </Field>
      </FieldGroup>
      <Trap />
      <div className="mt-6">
        <FormFailure failure={failure} />
      </div>
      <SubmitButton pending={pending} busy="Sending…" size="xl" className="mt-2 w-full sm:w-auto">
        Send message
      </SubmitButton>
    </form>
  );
}
