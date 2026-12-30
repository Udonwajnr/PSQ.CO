"use client";

import { useState } from "react";
import { permissionLabels, roleLabels } from "@/config/staff-labels";
import { SelectField } from "@/components/shared/form-field";

/** Role and permissions. `grantable` lists what the person using the form may hand out. */
export function AccessFields({
  field,
  grantable,
  role: startRole,
  permissions: startPermissions = [],
  removable,
}) {
  const roles = Object.keys(grantable);
  const [role, setRole] = useState(startRole ?? roles[0]);
  const { onChange, ...roleField } = field("role");
  return (
    <>
      <SelectField
        {...roleField}
        label="Role"
        line={false}
        value={role}
        onChange={(event) => {
          setRole(event.target.value);
          onChange();
        }}
        options={[
          ...roles.map((value) => ({ value, label: roleLabels[value] })),
          ...(removable ? [{ value: "CUSTOMER", label: "Not on the team any more" }] : []),
        ]}
      />
      {role === "CUSTOMER" ? (
        <p className="text-sm">They keep their customer account but can no longer open this admin.</p>
      ) : (
        <fieldset>
          <legend className="mb-2 text-sm font-medium">What they may do</legend>
          <div className="grid gap-x-4 sm:grid-cols-2">
            {grantable[role].map((name) => (
              <label key={`${role}-${name}`} className="flex min-h-9 items-center gap-2.5 text-sm">
                <input
                  type="checkbox"
                  name={`can:${name}`}
                  defaultChecked={startPermissions.includes(name)}
                  className="size-4 accent-foreground"
                />
                {permissionLabels[name]}
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </>
  );
}

/** Checkbox names back to a list. Boxes of another role are not on screen, so they are not sent. */
export const readAccess = ({ role, ...values }) => ({
  role,
  permissions: Object.keys(values).flatMap((name) => (name.startsWith("can:") ? name.slice(4) : [])),
});
