"use client";

import { useState } from "react";
import { sendJson } from "@/lib/api";
import { leaveTo } from "@/lib/leave-to";

/** Ends the session on the server, then loads a fresh page so nothing private stays in memory. */
export function SignOutButton({ home = "/", className }) {
  const [state, setState] = useState("idle");

  async function signOut() {
    if (state === "busy") return;
    setState("busy");
    try {
      await sendJson("/api/auth/logout");
      await leaveTo(home);
    } catch {
      setState("failed");
    }
  }

  return (
    <button
      type="button"
      onClick={signOut}
      aria-disabled={state === "busy" || undefined}
      className={className}
    >
      <span aria-live="polite">
        {{ idle: "Sign out", busy: "Signing out…", failed: "Didn’t work. Try again" }[state]}
      </span>
    </button>
  );
}
