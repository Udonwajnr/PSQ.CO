"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "@/hooks/use-form";
import { sendJson } from "@/lib/api";
import { currentPasswordProblem, emailProblem } from "@/lib/form-checks";
import { leaveTo } from "@/lib/leave-to";
import { safePath } from "@/lib/safe-path";
import { CodeForm } from "@/components/shared/code-form";
import { FormFailure, PasswordField, TextField } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { FieldGroup } from "@/components/ui/field";

/** Used by the store and the admin. A full page load follows, so nothing from before signing in is kept. */
export function LoginForm({ home, line = true, children }) {
  const params = useSearchParams();
  const [unconfirmed, setUnconfirmed] = useState(null);
  const [resent, setResent] = useState(false);
  const [needsCode, setNeedsCode] = useState(false);
  const finish = () => leaveTo(safePath(params.get("next"), home));
  const { formProps, field, failure, pending } = useForm({
    id: "login",
    checks: { email: emailProblem, password: currentPasswordProblem },
    submit: async ({ email, password }) => {
      setUnconfirmed(null);
      setResent(false);
      try {
        const answer = await sendJson("/api/auth/login", { body: { email, password } });
        if (answer.needsCode) return setNeedsCode(true);
      } catch (error) {
        if (error.status === 403 && error.fields?.email) setUnconfirmed(email);
        throw error;
      }
      return finish();
    },
  });

  async function resend() {
    setResent(
      await sendJson("/api/auth/resend-verification", { body: { email: unconfirmed } }).catch((e) => e),
    );
  }

  if (needsCode) return <CodeForm line={line} onDone={finish} onRestart={() => setNeedsCode(false)} />;

  return (
    <form {...formProps}>
      <FieldGroup>
        <TextField
          {...field("email")}
          label="Email address"
          type="email"
          autoComplete="username"
          line={line}
        />
        <PasswordField {...field("password")} autoComplete="current-password" line={line} />
        <FormFailure failure={failure} />
        {unconfirmed ? (
          <p role="status" className="text-sm">
            {resent ? (
              <ResendResult result={resent} />
            ) : (
              <button type="button" onClick={resend} className="min-h-11 underline underline-offset-4">
                Send the confirmation email again
              </button>
            )}
          </p>
        ) : null}
        <SubmitButton pending={pending} size={line ? "xl" : "lg"} className="w-full">
          Sign in
        </SubmitButton>
      </FieldGroup>
      <Link
        href="/forgot-password"
        className="mt-4 inline-flex min-h-11 items-center text-sm underline underline-offset-4"
      >
        Forgot your password?
      </Link>
      {children}
    </form>
  );
}

function ResendResult({ result }) {
  if (result instanceof Error) return result.message;
  return result.delivery === "development"
    ? "Development copy: nothing was sent. The message is in the .dev-mail folder."
    : "A new confirmation email is on its way.";
}
