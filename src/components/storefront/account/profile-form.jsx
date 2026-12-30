"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "@/hooks/use-form";
import { sendJson } from "@/lib/api";
import { phoneProblem, required } from "@/lib/form-checks";
import { FormFailure, TextField } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { FieldGroup } from "@/components/ui/field";

export function ProfileForm({ profile }) {
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const { formProps, field, failure, pending } = useForm({
    id: "profile",
    checks: {
      firstName: required("Enter your first name."),
      lastName: required("Enter your last name."),
      phone: (value) => (value.trim() ? phoneProblem(value) : null),
    },
    submit: async ({ firstName, lastName, phone }) => {
      setSaved(false);
      await sendJson("/api/account/profile", {
        method: "PATCH",
        body: { firstName, lastName, phone: phone.trim() || null },
      });
      setSaved(true);
      router.refresh();
    },
  });

  return (
    <form {...formProps} onInput={() => setSaved(false)}>
      <FieldGroup>
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            {...field("firstName")}
            label="First name"
            autoComplete="given-name"
            defaultValue={profile.firstName}
            maxLength={60}
          />
          <TextField
            {...field("lastName")}
            label="Last name"
            autoComplete="family-name"
            defaultValue={profile.lastName}
            maxLength={60}
          />
        </div>
        <TextField
          {...field("phone")}
          label="Phone (optional)"
          type="tel"
          autoComplete="tel"
          defaultValue={profile.phone ?? ""}
        />
        <FormFailure failure={failure} />
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <SubmitButton pending={pending} busy="Saving…" size="xl">
            Save details
          </SubmitButton>
          <p role="status">{saved ? "Your details are saved." : null}</p>
        </div>
      </FieldGroup>
    </form>
  );
}
