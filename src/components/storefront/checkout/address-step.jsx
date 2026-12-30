"use client";

import { useState } from "react";
import { useForm } from "@/hooks/use-form";
import { phoneProblem, required } from "@/lib/form-checks";
import { nigerianStates } from "@/lib/nigerian-states";
import { FormFailure, SelectField, TextField } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { AddressLines } from "@/components/storefront/account/address-lines";
import { ChoiceCard } from "@/components/storefront/checkout/choice-card";
import { FieldGroup } from "@/components/ui/field";

const checks = {
  recipientName: required("Enter the name of the person receiving it."),
  phone: phoneProblem,
  street: required("Enter the street and house number."),
  city: required("Enter the city or town."),
  state: required("Enter the state or region."),
};
const NEW = "new";

/** A saved address, or a new one. A visitor has no saved ones and sees the form at once. */
export function AddressStep({ contact, addresses, countries, chosen, canSave, onDone }) {
  const [choice, setChoice] = useState(
    chosen ? (chosen.address.id ?? NEW) : ((addresses.find((a) => a.isDefault) ?? addresses[0])?.id ?? NEW),
  );
  const isNew = choice === NEW;
  const { formProps, field, failure, pending } = useForm({
    id: "delivery",
    checks: isNew ? checks : {},
    submit: ({ saveAddress, choice: _choice, ...address }) =>
      onDone(
        isNew
          ? { address, save: Boolean(saveAddress) }
          : { address: addresses.find(({ id }) => id === choice), save: false },
      ),
  });
  const start = chosen && !chosen.address.id ? chosen.address : null;
  const text = (name, label, autoComplete, rest) => (
    <TextField
      {...field(name)}
      label={label}
      autoComplete={autoComplete}
      defaultValue={start?.[name] ?? ""}
      {...rest}
    />
  );

  return (
    <form {...formProps}>
      <FieldGroup>
        {addresses.length > 0 ? (
          <fieldset>
            <legend className="sr-only">Where should it go?</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {addresses.map((address) => (
                <ChoiceCard
                  key={address.id}
                  name="choice"
                  value={address.id}
                  checked={choice === address.id}
                  onChange={() => setChoice(address.id)}
                >
                  {address.label ? <strong className="block font-semibold">{address.label}</strong> : null}
                  <AddressLines address={{ ...address, country: address.countryName }} />
                </ChoiceCard>
              ))}
              <ChoiceCard name="choice" value={NEW} checked={isNew} onChange={() => setChoice(NEW)}>
                <strong className="block font-semibold">A new address</strong>
              </ChoiceCard>
            </div>
          </fieldset>
        ) : null}
        {isNew ? (
          <>
            <div className="grid gap-5 sm:grid-cols-2">
              {text("recipientName", "Recipient’s name", "shipping name", {
                maxLength: 120,
                defaultValue: start?.recipientName ?? `${contact?.firstName} ${contact?.lastName}`,
              })}
              {text("phone", "Phone for the courier", "shipping tel", {
                type: "tel",
                defaultValue: start?.phone ?? contact?.phone,
              })}
            </div>
            {text("street", "Street and house number", "shipping address-line1", { maxLength: 200 })}
            {text("streetExtra", "Flat, floor or landmark (optional)", "shipping address-line2", {
              maxLength: 200,
            })}
            <div className="grid gap-5 sm:grid-cols-2">
              {text("city", "City or town", "shipping address-level2", { maxLength: 100 })}
              {text("state", "State", "shipping address-level1", { maxLength: 100, list: "states" })}
              {text("postalCode", "Postal code (optional)", "shipping postal-code", { maxLength: 20 })}
              <SelectField
                {...field("country")}
                label="Country"
                autoComplete="shipping country"
                options={countries.filter(({ delivers }) => delivers)}
                defaultValue={start?.country}
              />
            </div>
            <datalist id="states">
              {nigerianStates.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
            {canSave ? (
              <label className="flex min-h-11 w-fit items-center gap-3">
                <input
                  type="checkbox"
                  name="saveAddress"
                  defaultChecked={chosen?.save}
                  className="size-5 accent-foreground"
                />
                Save this address to my account
              </label>
            ) : null}
          </>
        ) : null}
        <FormFailure failure={failure} />
        <SubmitButton pending={pending} size="xl" className="self-start">
          Continue to delivery
        </SubmitButton>
      </FieldGroup>
    </form>
  );
}
