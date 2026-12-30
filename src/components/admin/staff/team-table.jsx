"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAction } from "@/hooks/use-action";
import { useForm } from "@/hooks/use-form";
import { sendJson } from "@/lib/api";
import { permissionLabels, roleLabels, statusLabels } from "@/config/staff-labels";
import { AccessFields, readAccess } from "@/components/admin/staff/access-fields";
import { FormFailure, SelectField } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const nameOf = ({ firstName, lastName }) => `${firstName} ${lastName}`;

export function TeamTable({ team, grantable }) {
  const [openId, setOpenId] = useState(null);
  const [shown, setShown] = useState(null); // Kept while the dialog closes, so it does not go blank.
  const open = (member) => {
    setShown(member);
    setOpenId(member.id);
  };
  return (
    <>
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Role</TableHead>
              <TableHead className="max-md:hidden">Two-step sign-in</TableHead>
              <TableHead className="max-md:hidden">Last signed in</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {team.map((member) => (
              <TableRow key={member.id}>
                <TableCell className="whitespace-normal">
                  <p className="font-medium">
                    {nameOf(member)}
                    {member.isSelf ? <span className="font-normal text-muted-foreground"> (you)</span> : null}
                  </p>
                  <p className="[overflow-wrap:anywhere] text-muted-foreground">{member.email}</p>
                </TableCell>
                <TableCell>
                  {roleLabels[member.role]}
                  {member.status === "suspended" ? (
                    <Badge variant="destructive" className="ml-2">
                      {statusLabels.suspended}
                    </Badge>
                  ) : null}
                </TableCell>
                <TableCell className="max-md:hidden">{member.twoFactorEnabled ? "On" : "Off"}</TableCell>
                <TableCell className="max-md:hidden">{member.lastSeen}</TableCell>
                <TableCell className="text-right">
                  {member.editable ? (
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={`Change ${nameOf(member)}`}
                      onClick={() => open(member)}
                    >
                      Change
                    </Button>
                  ) : null}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Dialog open={openId !== null} onOpenChange={(next) => (next ? null : setOpenId(null))}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          {shown ? (
            <Member key={shown.id} member={shown} grantable={grantable} onDone={() => setOpenId(null)} />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

function Member({ member, grantable, onDone }) {
  const router = useRouter();
  const [note, setNote] = useState(null);
  const { run, busy, problem } = useAction();
  const { formProps, field, failure, pending } = useForm({
    id: "member",
    submit: async ({ status, ...access }) => {
      await sendJson(`/api/admin/staff/${member.id}`, {
        method: "PATCH",
        body: { ...readAccess(access), ...(status ? { status } : {}) },
      });
      onDone();
      router.refresh();
    },
  });
  // Permissions the person using this form cannot give would be lost on saving, so say so first.
  const lost = member.permissions.filter((name) => !grantable[member.role]?.includes(name));

  return (
    <>
      <DialogHeader>
        <DialogTitle>{nameOf(member)}</DialogTitle>
        <DialogDescription>
          Saving signs them out everywhere, so the change applies at once.
        </DialogDescription>
      </DialogHeader>
      <form {...formProps}>
        <FieldGroup>
          <AccessFields
            field={field}
            grantable={grantable}
            role={member.role}
            permissions={member.permissions}
            removable
          />
          {lost.length > 0 ? (
            <p className="text-sm">
              You cannot give these, so saving removes them:{" "}
              {lost.map((name) => permissionLabels[name].toLowerCase()).join(", ")}.
            </p>
          ) : null}
          <SelectField
            {...field("status")}
            label="Account"
            line={false}
            defaultValue={member.status}
            hint="A suspended person cannot sign in at all, not even to shop."
            options={Object.entries(statusLabels).map(([value, label]) => ({ value, label }))}
          />
          <FormFailure failure={failure} />
          <SubmitButton pending={pending} busy="Saving…">
            Save changes
          </SubmitButton>
        </FieldGroup>
      </form>
      <div className="flex flex-wrap gap-2 border-t pt-4">
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            run("out", `/api/admin/staff/${member.id}/sessions`, { method: "DELETE" }, () =>
              setNote("They are signed out on every device."),
            )
          }
        >
          {busy === "out" ? "Signing out…" : "Sign out everywhere"}
        </Button>
        {member.twoFactorEnabled ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              run("reset", `/api/admin/staff/${member.id}/two-factor`, { method: "DELETE" }, () =>
                setNote("Two-step sign-in is off for them until they set it up again."),
              )
            }
          >
            {busy === "reset" ? "Resetting…" : "Lost phone: reset two-step sign-in"}
          </Button>
        ) : null}
        <p role="status" className="w-full text-sm">
          {note}
        </p>
        <p role="alert" className="w-full text-sm text-destructive empty:hidden">
          {problem}
        </p>
      </div>
    </>
  );
}
