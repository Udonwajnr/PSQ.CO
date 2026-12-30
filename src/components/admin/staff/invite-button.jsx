"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { UserPlusIcon } from "lucide-react";
import { useForm } from "@/hooks/use-form";
import { sendJson } from "@/lib/api";
import { emailProblem } from "@/lib/form-checks";
import { AccessFields, readAccess } from "@/components/admin/staff/access-fields";
import { FormFailure, TextField } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";

export function InviteButton({ grantable }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(null);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setSent(null);
      }}
    >
      <DialogTrigger render={<Button />}>
        <UserPlusIcon aria-hidden="true" />
        Invite someone
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        {sent ? (
          <DialogHeader>
            <DialogTitle>Invitation ready for {sent.email}</DialogTitle>
            <DialogDescription>
              {sent.delivery === "development"
                ? "Development copy: no email was sent. The message is saved in the .dev-mail folder of this project."
                : "We emailed them a link. It works once, for 72 hours."}
            </DialogDescription>
          </DialogHeader>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Invite someone</DialogTitle>
              <DialogDescription>They get a link by email and choose their own password.</DialogDescription>
            </DialogHeader>
            <InviteForm grantable={grantable} onSent={setSent} />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function InviteForm({ grantable, onSent }) {
  const router = useRouter();
  const { formProps, field, failure, pending } = useForm({
    id: "invite",
    checks: { email: emailProblem },
    submit: async ({ email, ...access }) => {
      onSent(await sendJson("/api/admin/staff/invitations", { body: { email, ...readAccess(access) } }));
      router.refresh();
    },
  });
  return (
    <form {...formProps}>
      <FieldGroup>
        <TextField {...field("email")} label="Email address" type="email" autoComplete="off" line={false} />
        <AccessFields field={field} grantable={grantable} />
        <FormFailure failure={failure} />
        <SubmitButton pending={pending} busy="Sending…">
          Send invitation
        </SubmitButton>
      </FieldGroup>
    </form>
  );
}
