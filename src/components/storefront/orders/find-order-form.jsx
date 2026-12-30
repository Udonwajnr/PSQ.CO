"use client";

import { useState } from "react";
import { useForm } from "@/hooks/use-form";
import { sendJson } from "@/lib/api";
import { emailProblem, required } from "@/lib/form-checks";
import { FormFailure, TextField } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { SentNotice } from "@/components/storefront/account/sent-notice";
import { FieldGroup } from "@/components/ui/field";

/** The answer never tells whether the order exists. */
export function FindOrderForm() {
  const [delivery, setDelivery] = useState(null);
  const { formProps, field, failure, pending } = useForm({
    id: "find",
    checks: { number: required("Enter the order number."), email: emailProblem },
    submit: async (values) => setDelivery((await sendJson("/api/orders/find", { body: values })).delivery),
  });
  if (delivery) {
    return (
      <SentNotice title="Check your email" delivery={delivery}>
        <p>If that order exists, a link to it is on its way to the address on the order.</p>
      </SentNotice>
    );
  }
  return (
    <form {...formProps}>
      <FieldGroup>
        <TextField
          {...field("number")}
          label="Order number"
          hint="Such as PSQ-7K3M9XQD."
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
        />
        <TextField
          {...field("email")}
          label="Email you ordered with"
          type="email"
          autoComplete="email"
          maxLength={254}
        />
        <FormFailure failure={failure} />
        <SubmitButton pending={pending} size="xl" className="self-start">
          Email me the link
        </SubmitButton>
      </FieldGroup>
    </form>
  );
}
