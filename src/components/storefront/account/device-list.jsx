"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { sendJson } from "@/lib/api";
import { leaveTo } from "@/lib/leave-to";
import { Button } from "@/components/ui/button";

export function DeviceList({ devices }) {
  const router = useRouter();
  const [busy, setBusy] = useState(null);
  const [problem, setProblem] = useState(null);

  async function end(path, id, then) {
    if (busy) return;
    setBusy(id);
    setProblem(null);
    try {
      await sendJson(path, { method: "DELETE" });
      await then();
    } catch (error) {
      setProblem(error.message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <ul>
        {devices.map(({ id, name, since, current }) => (
          <li key={id} className="flex items-center justify-between gap-4 border-b py-3 first:border-t">
            <div>
              <p>{name}</p>
              <p className="text-sm text-muted-foreground">
                {current ? "This device, signed in" : "Signed in"} {since}
              </p>
            </div>
            {current ? null : (
              <button
                type="button"
                aria-label={`Sign out ${name}, signed in ${since}`}
                onClick={() => end(`/api/account/sessions/${id}`, id, () => router.refresh())}
                className="min-h-11 lowercase underline underline-offset-4"
              >
                {busy === id ? "Signing out…" : "Sign out"}
              </button>
            )}
          </li>
        ))}
      </ul>
      <Button
        variant="outline"
        size="xl"
        className="mt-6 border-foreground"
        onClick={() => end("/api/account/sessions", "all", () => leaveTo("/login"))}
      >
        {busy === "all" ? "Signing out…" : "Sign out everywhere"}
      </Button>
      <p role="alert" className="mt-3 text-sm text-destructive">
        {problem}
      </p>
    </>
  );
}
