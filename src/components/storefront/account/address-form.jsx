"use client";

import { useEffect, useRef } from "react";
import { useForm } from "@/hooks/use-form";
import { sendJson } from "@/lib/api";
import { phoneProblem, required } from "@/lib/form-checks";
import { FormFailure, SelectField, TextField } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { FieldGroup } from "@/components/ui/field";

const checks = {
  recipientName: required("Enter the name of the person receiving it."),
  phone: phoneProblem,
  street: required("Enter the street and house number."),
  city: required("Enter the city or town."),
  state: required("Enter the state or region."),
};

/** Adds an address, or edits the one it is given. */
export function AddressForm({ address, countries, first, onSaved, onCancel }) {
  const heading = useRef(null);
  useEffect(() => heading.current.focus(), []);
  const { formProps, field, failure, pending } = useForm({
    id: "address",
    checks,
    submit: async ({ isDefault, ...values }) => {
      await sendJson(address ? `/api/account/addresses/${address.id}` : "/api/account/addresses", {
        method: address ? "PATCH" : "POST",
        body: { ...values, ...(isDefault ? { isDefault: true } : {}) },
      });
      onSaved();
    },
  });
  const text = (name, label, autoComplete, rest) => (
    <TextField
      {...field(name)}
      label={label}
      autoComplete={autoComplete}
      defaultValue={address?.[name] ?? ""}
      {...rest}
    />
  );

  return (
    <form {...formProps} className="border-t pt-6">
      <h2 ref={heading} tabIndex={-1} className="mb-6 type-heading outline-none">
        {address ? "Edit address" : "New address"}
      </h2>
      <FieldGroup>
        <div className="grid gap-5 sm:grid-cols-2">
          {text("recipientName", "Recipient’s name", "shipping name", { maxLength: 120 })}
          {text("phone", "Phone for the courier", "shipping tel", { type: "tel" })}
        </div>
        {text("street", "Street and house number", "shipping address-line1", { maxLength: 200 })}
        {text("streetExtra", "Flat, floor or landmark (optional)", "shipping address-line2", {
          maxLength: 200,
        })}
        <div className="grid gap-5 sm:grid-cols-2">
          {text("city", "City or town", "shipping address-level2", { maxLength: 100 })}
          {text("state", "State or region", "shipping address-level1", { maxLength: 100 })}
          {text("postalCode", "Postal code (optional)", "shipping postal-code", { maxLength: 20 })}
          <SelectField
            {...field("country")}
            label="Country"
            autoComplete="shipping country"
            options={countries}
            defaultValue={address?.country ?? "NG"}
          />
        </div>
        {text("label", "Name for this address (optional)", "off", {
          maxLength: 40,
          hint: "Such as Home or Office.",
        })}
        {first || address?.isDefault ? (
          <p className="text-sm text-muted-foreground">This is your default address.</p>
        ) : (
          <label className="flex min-h-11 w-fit items-center gap-3">
            <input type="checkbox" name="isDefault" className="size-5 accent-foreground" />
            Make this my default address
          </label>
        )}
        <FormFailure failure={failure} />
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <SubmitButton pending={pending} busy="Saving…" size="xl">
            Save address
          </SubmitButton>
          <button
            type="button"
            onClick={onCancel}
            className="min-h-11 lowercase underline underline-offset-4"
          >
            Cancel
          </button>
        </div>
      </FieldGroup>
    </form>
  );
}
