"use client";

import { useEffect, useRef, useState } from "react";
import { useForm } from "@/hooks/use-form";
import { sendJson } from "@/lib/api";
import { FormFailure, TextField } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { FieldGroup } from "@/components/ui/field";

export const codeProblem = (value) =>
  /^\d{6}$/.test(value.replace(/\s/g, "")) ? null : "Enter the six digits.";
const textButton = "min-h-11 text-sm underline underline-offset-4";

/** The second step of signing in. */
export function CodeForm({ line, onDone, onRestart }) {
  const [backup, setBackup] = useState(false);
  const heading = useRef(null);
  useEffect(() => heading.current.focus(), []);
  const { formProps, field, failure, pending } = useForm({
    id: "code",
    checks: { code: backup ? (value) => (value.trim() ? null : "Enter a backup code.") : codeProblem },
    submit: async ({ code }) => {
      await sendJson("/api/auth/two-factor", { body: { code } });
      await onDone();
    },
  });

  return (
    <form {...formProps}>
      <h2 ref={heading} tabIndex={-1} className="mb-5 font-semibold outline-none">
        One more step
      </h2>
      <FieldGroup>
        <TextField
          key={backup ? "backup" : "app"}
          {...field("code")}
          label={backup ? "Backup code" : "Code from your authenticator app"}
          inputMode={backup ? undefined : "numeric"}
          autoComplete="one-time-code"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={24}
          line={line}
          className="tracking-widest"
        />
        <FormFailure failure={failure} />
        <SubmitButton pending={pending} size={line ? "xl" : "lg"} className="w-full">
          Continue
        </SubmitButton>
      </FieldGroup>
      <div className="mt-3 flex flex-wrap justify-between gap-x-6">
        <button type="button" className={textButton} onClick={() => setBackup((current) => !current)}>
          {backup ? "Use the app instead" : "Use a backup code"}
        </button>
        <button type="button" className={textButton} onClick={onRestart}>
          Start again
        </button>
      </div>
    </form>
  );
}
