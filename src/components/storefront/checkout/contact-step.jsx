"use client";

import Link from "next/link";
import { useForm } from "@/hooks/use-form";
import { emailProblem, phoneProblem, required } from "@/lib/form-checks";
import { TextField } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { FieldGroup } from "@/components/ui/field";

const checks = {
  firstName: required("Enter your first name."),
  lastName: required("Enter your last name."),
  email: emailProblem,
  phone: phoneProblem,
};

export function ContactStep({ start, signedIn, onDone }) {
  const { formProps, field, pending } = useForm({ id: "contact", checks, submit: onDone });
  const text = (name, label, autoComplete, rest) => (
    <TextField
      {...field(name)}
      label={label}
      autoComplete={autoComplete}
      defaultValue={start?.[name] ?? ""}
      {...rest}
    />
  );
  return (
    <form {...formProps}>
      <FieldGroup>
        {signedIn ? null : (
          <p>
            No account needed. If you have one,{" "}
            <Link href="/login?next=/checkout" className="underline underline-offset-4">
              sign in
            </Link>{" "}
            to use your saved addresses.
          </p>
        )}
        <div className="grid gap-5 sm:grid-cols-2">
          {text("firstName", "First name", "given-name", { maxLength: 60 })}
          {text("lastName", "Last name", "family-name", { maxLength: 60 })}
        </div>
        {text("email", "Email", "email", { type: "email", inputMode: "email", maxLength: 254 })}
        {text("phone", "Phone", "tel", { type: "tel", hint: "For questions about your delivery." })}
        <SubmitButton pending={pending} size="xl" className="self-start">
          Continue to address
        </SubmitButton>
      </FieldGroup>
    </form>
  );
}
