"use client";

import { useState } from "react";
import { useForm } from "@/hooks/use-form";
import { sendJson } from "@/lib/api";
import { currentPasswordProblem, emailProblem } from "@/lib/form-checks";
import { FormFailure, PasswordField, TextField } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { SentNotice } from "@/components/storefront/account/sent-notice";
import { FieldGroup } from "@/components/ui/field";

const textButton = "min-h-11 lowercase underline underline-offset-4";

export function EmailForm({ email }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(null);
  const { formProps, field, failure, pending } = useForm({
    id: "email-change",
    checks: { email: emailProblem, password: currentPasswordProblem },
    submit: async (values) => {
      const { delivery } = await sendJson("/api/account/email", { body: values });
      setSent({ to: values.email, delivery });
    },
  });
  if (sent) {
    return (
      <SentNotice title="Check your new inbox" delivery={sent.delivery}>
        <p>
          Open the link we sent to <span className="break-all">{sent.to}</span> while you are signed in here.
          Until then, {email} stays your address.
        </p>
      </SentNotice>
    );
  }
  if (!open) {
    return (
      <button type="button" className={textButton} onClick={() => setOpen(true)}>
        Change email address
      </button>
    );
  }
  return (
    <form {...formProps} className="mt-4">
      <FieldGroup>
        <TextField
          {...field("email")}
          label="New email address"
          type="email"
          autoComplete="email"
          autoFocus
        />
        <PasswordField {...field("password")} label="Your password" autoComplete="current-password" />
        <FormFailure failure={failure} />
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <SubmitButton pending={pending} size="xl">
            Send the link
          </SubmitButton>
          <button type="button" className={textButton} onClick={() => setOpen(false)}>
            Cancel
          </button>
        </div>
      </FieldGroup>
    </form>
  );
}
