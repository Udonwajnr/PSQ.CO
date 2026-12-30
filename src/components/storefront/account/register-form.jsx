"use client";

import { useForm } from "@/hooks/use-form";
import { sendJson } from "@/lib/api";
import { emailProblem, newPasswordProblem, PASSWORD_MIN, required } from "@/lib/form-checks";
import { leaveTo } from "@/lib/leave-to";
import { FormFailure, PasswordField, TextField } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { FieldGroup } from "@/components/ui/field";
import { TextLink } from "@/components/storefront/text-link";

export function RegisterForm() {
  const { formProps, field, failure, pending } = useForm({
    id: "register",
    checks: {
      firstName: required("Enter your first name."),
      lastName: required("Enter your last name."),
      email: emailProblem,
      password: newPasswordProblem,
    },
    submit: async (values) => {
      await sendJson("/api/auth/register", { body: values });
      return leaveTo("/account");
    },
  });

  return (
    <form {...formProps}>
      <FieldGroup>
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField {...field("firstName")} label="First name" autoComplete="given-name" maxLength={60} />
          <TextField {...field("lastName")} label="Last name" autoComplete="family-name" maxLength={60} />
        </div>
        <TextField {...field("email")} label="Email address" type="email" autoComplete="username" />
        <PasswordField
          {...field("password")}
          autoComplete="new-password"
          hint={`At least ${PASSWORD_MIN} characters. A few words together work well.`}
        />
        <FormFailure failure={failure} />
        <SubmitButton pending={pending} size="xl" className="w-full">
          Create account
        </SubmitButton>
      </FieldGroup>
      <div className="mt-8 border-t pt-4">
        <p>Already have an account?</p>
        <TextLink href="/login">Sign in</TextLink>
      </div>
    </form>
  );
}
