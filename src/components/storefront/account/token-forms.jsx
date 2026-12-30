"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "@/hooks/use-form";
import { sendJson } from "@/lib/api";
import { currentPasswordProblem, newPasswordProblem, PASSWORD_MIN, required } from "@/lib/form-checks";
import { leaveTo } from "@/lib/leave-to";
import { FormFailure, PasswordField, TextField } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { FieldGroup } from "@/components/ui/field";
import { SentNotice } from "@/components/storefront/account/sent-notice";
import { TextLink } from "@/components/storefront/text-link";

/* Forms opened from a link in an email. The link carries a one-time token. */

const TOKEN = /^[\w-]{43}$/;

function BrokenLink({ href, label }) {
  return (
    <div className="border-t pt-6">
      <p className="max-w-prose">This link is incomplete, has expired or was already used.</p>
      <TextLink href={href} className="mt-3">
        {label}
      </TextLink>
    </div>
  );
}

export function VerifyEmailForm() {
  const token = useSearchParams().get("token") ?? "";
  const { formProps, field, failure, pending } = useForm({
    id: "verify",
    checks: { password: currentPasswordProblem },
    submit: async ({ password }) => {
      await sendJson("/api/auth/verify-email", { body: { token, password } });
      await leaveTo("/account");
    },
  });
  if (!TOKEN.test(token)) return <BrokenLink href="/login" label="Sign in to get a new one" />;

  return (
    <form {...formProps}>
      <FieldGroup>
        <PasswordField {...field("password")} label="Your password" autoComplete="current-password" />
        <FormFailure failure={failure}>
          {failure?.status === 400 ? <TextLink href="/login">Sign in to get a new one</TextLink> : null}
        </FormFailure>
        <SubmitButton pending={pending} size="xl" className="w-full">
          Confirm and sign in
        </SubmitButton>
      </FieldGroup>
      <TextLink href="/forgot-password" className="mt-4">
        This isn’t my password
      </TextLink>
    </form>
  );
}

export function ResetPasswordForm() {
  const token = useSearchParams().get("token") ?? "";
  const [done, setDone] = useState(false);
  const { formProps, field, failure, pending } = useForm({
    id: "reset",
    checks: {
      password: newPasswordProblem,
      repeated: (value, { password }) => (value === password ? null : "The two passwords are different."),
    },
    submit: async ({ password }) => {
      await sendJson("/api/auth/reset-password", { body: { token, password } });
      setDone(true);
    },
  });
  if (done) {
    return (
      <SentNotice title="Your password is changed">
        <p>Every device was signed out. Sign in with your new password.</p>
        <TextLink href="/login">Sign in</TextLink>
      </SentNotice>
    );
  }
  if (!TOKEN.test(token)) return <BrokenLink href="/forgot-password" label="Ask for a new link" />;

  return (
    <form {...formProps}>
      <FieldGroup>
        <PasswordField
          {...field("password")}
          label="New password"
          autoComplete="new-password"
          hint={`At least ${PASSWORD_MIN} characters.`}
        />
        <PasswordField {...field("repeated")} label="New password again" autoComplete="new-password" />
        <FormFailure failure={failure}>
          {failure?.status === 400 ? <TextLink href="/forgot-password">Ask for a new link</TextLink> : null}
        </FormFailure>
        <SubmitButton pending={pending} size="xl" className="w-full">
          Save new password
        </SubmitButton>
      </FieldGroup>
    </form>
  );
}

/** `hasAccount` decides between confirming a password and choosing one. The server decides again. */
export function InvitationForm({ token, hasAccount }) {
  const { formProps, field, failure, pending } = useForm({
    id: "invitation",
    checks: hasAccount
      ? { password: currentPasswordProblem }
      : {
          firstName: required("Enter your first name."),
          lastName: required("Enter your last name."),
          password: newPasswordProblem,
        },
    submit: async (values) => {
      await sendJson("/api/auth/staff-invitation", { body: { token, ...values } });
      await leaveTo("/admin");
    },
  });

  return (
    <form {...formProps}>
      <FieldGroup>
        {hasAccount ? (
          <PasswordField {...field("password")} label="Your store password" autoComplete="current-password" />
        ) : (
          <>
            <TextField {...field("firstName")} label="First name" autoComplete="given-name" maxLength={60} />
            <TextField {...field("lastName")} label="Last name" autoComplete="family-name" maxLength={60} />
            <PasswordField
              {...field("password")}
              label="Choose a password"
              autoComplete="new-password"
              hint={`At least ${PASSWORD_MIN} characters.`}
            />
          </>
        )}
        <FormFailure failure={failure} />
        <SubmitButton pending={pending} size="xl" className="w-full">
          Join the team
        </SubmitButton>
      </FieldGroup>
      {hasAccount ? (
        <TextLink href="/forgot-password" className="mt-4">
          Forgot your password?
        </TextLink>
      ) : null}
    </form>
  );
}
