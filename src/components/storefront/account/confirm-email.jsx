"use client";

import { useState } from "react";
import { sendJson } from "@/lib/api";
import { SentNotice } from "@/components/storefront/account/sent-notice";
import { TextLink } from "@/components/storefront/text-link";
import { Button } from "@/components/ui/button";

export function ConfirmEmail({ token }) {
  const [state, setState] = useState({});

  async function confirm() {
    if (state.busy) return;
    setState({ busy: true });
    try {
      const { email } = await sendJson("/api/account/email", { method: "PUT", body: { token } });
      setState({ email });
    } catch (error) {
      setState({ problem: error.message });
    }
  }

  if (state.email) {
    return (
      <SentNotice title="Your address is changed">
        <p>
          Sign in with <span className="break-all">{state.email}</span> from now on. Your other devices were
          signed out.
        </p>
        <TextLink href="/account/profile">Back to your profile</TextLink>
      </SentNotice>
    );
  }
  return (
    <div className="border-t py-6">
      {token ? (
        <>
          <p className="mb-6 max-w-prose">Use the address this link was sent to for your account?</p>
          <Button size="xl" onClick={confirm} aria-disabled={state.busy || undefined}>
            {state.busy ? "One moment…" : "Confirm new address"}
          </Button>
        </>
      ) : (
        <p>This link is incomplete. Open it again from the email.</p>
      )}
      <div role="alert">
        {state.problem ? (
          <>
            <p className="mt-6 text-destructive">{state.problem}</p>
            <TextLink href="/account/profile">Ask for a new link</TextLink>
          </>
        ) : null}
      </div>
    </div>
  );
}
