"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { sendFile, sendJson } from "@/lib/api";
import { Button } from "@/components/ui/button";

const MAX_BYTES = 8 * 1024 * 1024;

export function PhotoForm({ image, initials }) {
  const router = useRouter();
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);

  async function run(work) {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      await work();
      router.refresh();
    } catch (error) {
      setProblem(error.message);
    } finally {
      setBusy(false);
    }
  }

  function choose(event) {
    const [file] = event.target.files;
    event.target.value = ""; // So the same file can be chosen again.
    if (!file) return;
    if (file.size > MAX_BYTES) return setProblem("This picture is over 8 MB. Choose a smaller one.");
    run(() => sendFile("/api/account/photo", file));
  }

  return (
    <div className="flex flex-wrap items-center gap-6">
      {image ? (
        <Image
          src={image}
          alt="Your photo"
          width={96}
          height={96}
          unoptimized // Private: it must not pass through the shared image cache.
          className="size-24 object-cover"
        />
      ) : (
        <span aria-hidden="true" className="grid size-24 place-items-center bg-muted font-mono text-2xl">
          {initials}
        </span>
      )}
      <div>
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label="Choose a photo"
          onChange={choose}
          hidden
        />
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Button
            variant="outline"
            size="xl"
            className="border-foreground"
            aria-disabled={busy || undefined}
            onClick={() => input.current.click()}
          >
            {busy ? "One moment…" : image ? "Change photo" : "Add a photo"}
          </Button>
          {image ? (
            <button
              type="button"
              className="min-h-11 lowercase underline underline-offset-4"
              onClick={() => run(() => sendJson("/api/account/photo", { method: "DELETE" }))}
            >
              Remove
            </button>
          ) : null}
        </div>
        <p className="mt-2 text-sm text-muted-foreground">JPEG, PNG or WebP, up to 8 MB. Only you see it.</p>
        <p role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      </div>
    </div>
  );
}
