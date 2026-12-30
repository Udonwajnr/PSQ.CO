"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { encode } from "uqr";
import { useForm } from "@/hooks/use-form";
import { sendJson } from "@/lib/api";
import { currentPasswordProblem } from "@/lib/form-checks";
import { codeProblem } from "@/components/shared/code-form";
import { FormFailure, PasswordField, TextField } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";

const PATH = "/api/account/two-factor";

/** Off, being set up, or on. */
export function TwoFactorPanel({ enabled }) {
  const router = useRouter();
  const [setup, setSetup] = useState(null);
  const [codes, setCodes] = useState(null);
  const [asking, setAsking] = useState(null);
  const [note, setNote] = useState(null);
  const reset = (text) => {
    setSetup(null);
    setAsking(null);
    setNote(text);
    router.refresh();
  };

  let content;
  if (setup) {
    content = (
      <Setup {...setup} onCancel={() => setSetup(null)} onDone={() => reset("Two-step sign-in is on.")} />
    );
  } else if (codes) {
    content = (
      <>
        <BackupCodes codes={codes} />
        <Button className="mt-4" onClick={() => setCodes(null)}>
          I have saved them
        </Button>
      </>
    );
  } else if (asking || !enabled) {
    content = (
      <PasswordStep
        key={asking ?? "start"}
        {...{
          renew: {
            text: "New codes replace every earlier one.",
            button: "Make new codes",
            send: (body) => sendJson(`${PATH}/backup-codes`, { body }),
            done: ({ backupCodes }) => {
              setAsking(null);
              setCodes(backupCodes);
            },
          },
          off: {
            text: "After this, your password alone opens the admin.",
            button: "Turn off",
            send: (body) => sendJson(PATH, { method: "DELETE", body }),
            done: () => reset("Two-step sign-in is off."),
          },
          start: {
            text: "You need an authenticator app on your phone, such as Google Authenticator or 1Password. Enter your password to begin.",
            button: "Set up two-step sign-in",
            send: (body) => sendJson(PATH, { body }),
            done: setSetup,
          },
        }[asking ?? "start"]}
        onCancel={asking ? () => setAsking(null) : null}
      />
    );
  } else {
    content = (
      <>
        <p className="text-sm">
          Signing in asks for a code from your authenticator app. If you lose your phone, use a backup code.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setAsking("renew")}>
            Make new backup codes
          </Button>
          <Button variant="outline" onClick={() => setAsking("off")}>
            Turn off
          </Button>
        </div>
      </>
    );
  }

  return (
    <section className="max-w-xl rounded-lg border p-5">
      <h2 className="mb-3 font-semibold">Two-step sign-in is {enabled ? "on" : "off"}</h2>
      {content}
      <p role="status" className="mt-3 text-sm empty:hidden">
        {note}
      </p>
    </section>
  );
}

function PasswordStep({ text, button, send, done, onCancel }) {
  const { formProps, field, failure, pending } = useForm({
    id: "confirm",
    checks: { password: currentPasswordProblem },
    submit: async ({ password }) => done(await send({ password })),
  });
  return (
    <form {...formProps}>
      <FieldGroup>
        <p className="text-sm">{text}</p>
        <PasswordField
          {...field("password")}
          label="Your password"
          autoComplete="current-password"
          line={false}
        />
        <FormFailure failure={failure} />
        <div className="flex gap-2">
          <SubmitButton pending={pending}>{button}</SubmitButton>
          {onCancel ? (
            <Button variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
          ) : null}
        </div>
      </FieldGroup>
    </form>
  );
}

function Setup({ uri, backupCodes, onCancel, onDone }) {
  const secret = new URL(uri).searchParams.get("secret");
  const { formProps, field, failure, pending } = useForm({
    id: "setup",
    checks: { code: codeProblem },
    submit: async ({ code }) => {
      await sendJson(PATH, { method: "PUT", body: { code } });
      onDone();
    },
  });
  return (
    <ol className="flex flex-col gap-6 text-sm">
      <li>
        <h3 className="mb-2 font-medium">1. Scan this with your authenticator app</h3>
        <QrCode value={uri} />
        <p className="mt-2 text-muted-foreground">
          Can’t scan it? Type this key into the app:{" "}
          <code className="break-all text-foreground">{secret.match(/.{1,4}/g).join(" ")}</code>
        </p>
      </li>
      <li>
        <h3 className="mb-2 font-medium">2. Save your backup codes</h3>
        <BackupCodes codes={backupCodes} />
      </li>
      <li>
        <h3 className="mb-2 font-medium">3. Enter the code the app shows now</h3>
        <form {...formProps}>
          <FieldGroup>
            <TextField
              {...field("code")}
              label="Six-digit code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={7}
              line={false}
              className="max-w-40 tracking-widest"
            />
            <FormFailure failure={failure} />
            <div className="flex gap-2">
              <SubmitButton pending={pending}>Turn on</SubmitButton>
              <Button variant="ghost" onClick={onCancel}>
                Cancel
              </Button>
            </div>
          </FieldGroup>
        </form>
      </li>
    </ol>
  );
}

/** Drawn in the browser: the secret inside must not travel to a picture service. */
function QrCode({ value }) {
  const { data, size } = encode(value, { border: 2 });
  const path = data.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : ""))).join("");
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label="QR code for your authenticator app"
      shapeRendering="crispEdges"
      className="size-48 rounded-md border bg-white text-black"
    >
      <path d={path} fill="currentColor" />
    </svg>
  );
}

function BackupCodes({ codes }) {
  return (
    <>
      <p className="mb-2 text-sm">
        Each works once, if you lose your phone. Keep them somewhere safe: they are not shown again.
      </p>
      <ul className="grid w-fit grid-cols-2 gap-x-8 gap-y-1 rounded-md bg-muted p-4 font-mono text-sm">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
    </>
  );
}
