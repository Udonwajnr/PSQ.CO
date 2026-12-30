"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { sendJson } from "@/lib/api";

/** One request behind a button, then fresh data for the page. `busy` holds the name of what is running. */
export function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(null);
  const [problem, setProblem] = useState(null);

  async function run(name, path, options, then) {
    if (busy) return;
    setBusy(name);
    setProblem(null);
    try {
      const answer = await sendJson(path, options);
      await then?.(answer);
      router.refresh();
    } catch (error) {
      setProblem(error.message);
    } finally {
      setBusy(null);
    }
  }
  return { run, busy, problem };
}
