"use client";

import { useAction } from "@/hooks/use-action";
import { roleLabels } from "@/config/staff-labels";
import { Button } from "@/components/ui/button";

export function InvitationList({ invitations }) {
  const { run, busy, problem } = useAction();
  if (invitations.length === 0) return null;
  return (
    <section>
      <h2 className="mb-2 font-semibold">Waiting to join</h2>
      <ul className="divide-y rounded-lg border">
        {invitations.map(({ id, email, role, expires }) => (
          <li
            key={id}
            className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 text-sm"
          >
            <div className="min-w-0">
              <p className="font-medium break-all">{email}</p>
              <p className="text-muted-foreground">
                {roleLabels[role]}, link works until {expires}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              aria-label={`Cancel the invitation for ${email}`}
              onClick={() => run(id, `/api/admin/staff/invitations/${id}`, { method: "DELETE" })}
            >
              {busy === id ? "Cancelling…" : "Cancel invitation"}
            </Button>
          </li>
        ))}
      </ul>
      <p role="alert" className="mt-2 text-sm text-destructive">
        {problem}
      </p>
    </section>
  );
}
