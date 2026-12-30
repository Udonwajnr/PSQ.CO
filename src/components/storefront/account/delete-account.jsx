"use client";

import { useState } from "react";
import { useForm } from "@/hooks/use-form";
import { sendJson } from "@/lib/api";
import { currentPasswordProblem } from "@/lib/form-checks";
import { leaveTo } from "@/lib/leave-to";
import { FormFailure, PasswordField } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { FieldGroup } from "@/components/ui/field";

const textButton = "min-h-11 lowercase underline underline-offset-4";

export function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const { formProps, field, failure, pending } = useForm({
    id: "delete",
    checks: { password: currentPasswordProblem },
    submit: async ({ password }) => {
      await sendJson("/api/account", { method: "DELETE", body: { password } });
      await leaveTo("/");
    },
  });
  return (
    <>
      <p className="max-w-prose">
        This erases your details, saved addresses and photo for good. The store keeps its records of past
        orders.
      </p>
      {open ? (
        <form {...formProps} className="mt-6">
          <FieldGroup>
            <PasswordField
              {...field("password")}
              label="Your password, to confirm"
              autoComplete="current-password"
              autoFocus
            />
            <FormFailure failure={failure} />
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <SubmitButton pending={pending} busy="Deleting…" size="xl" variant="destructive">
                Delete my account
              </SubmitButton>
              <button type="button" className={textButton} onClick={() => setOpen(false)}>
                Keep it
              </button>
            </div>
          </FieldGroup>
        </form>
      ) : (
        <button type="button" className={`${textButton} text-destructive`} onClick={() => setOpen(true)}>
          Delete account
        </button>
      )}
    </>
  );
}
