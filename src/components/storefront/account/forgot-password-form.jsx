"use client";

import { useState } from "react";
import { useForm } from "@/hooks/use-form";
import { sendJson } from "@/lib/api";
import { emailProblem } from "@/lib/form-checks";
import { FormFailure, TextField } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { FieldGroup } from "@/components/ui/field";
import { SentNotice } from "@/components/storefront/account/sent-notice";
import { TextLink } from "@/components/storefront/text-link";

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(null);
  const { formProps, field, failure, pending } = useForm({
    id: "forgot",
    checks: { email: emailProblem },
    submit: async ({ email }) => {
      const { delivery } = await sendJson("/api/auth/forgot-password", { body: { email } });
      setSent({ delivery, email: email.trim() });
    },
  });

  if (sent) {
    return (
      <SentNotice title="Check your email" delivery={sent.delivery}>
        <p>
          If <strong className="break-all">{sent.email}</strong> has an account, a link to choose a new
          password is on its way. It works for one hour.
        </p>
        <TextLink href="/login">Back to sign in</TextLink>
      </SentNotice>
    );
  }

  return (
    <form {...formProps}>
      <FieldGroup>
        <TextField {...field("email")} label="Email address" type="email" autoComplete="username" />
        <FormFailure failure={failure} />
        <SubmitButton pending={pending} size="xl" className="w-full">
          Send the link
        </SubmitButton>
      </FieldGroup>
    </form>
  );
}
