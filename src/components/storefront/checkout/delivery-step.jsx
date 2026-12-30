"use client";

import { useState } from "react";
import { useForm } from "@/hooks/use-form";
import { formatPrice } from "@/lib/catalogue";
import { FormFailure } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { ChoiceCard } from "@/components/storefront/checkout/choice-card";
import { FieldGroup } from "@/components/ui/field";

export function DeliveryStep({ methods, chosen, onDone, onChangeAddress }) {
  const [choice, setChoice] = useState(chosen);
  const { formProps, failure, pending } = useForm({ id: "method", submit: () => onDone(choice) });

  if (methods.length === 0) {
    return (
      <div role="alert">
        <p>We don’t deliver to this address yet.</p>
        <button
          type="button"
          onClick={onChangeAddress}
          className="min-h-11 lowercase underline underline-offset-4"
        >
          Use another address
        </button>
      </div>
    );
  }
  return (
    <form {...formProps}>
      <FieldGroup>
        <fieldset>
          <legend className="sr-only">How should it be delivered?</legend>
          <div className="grid gap-3">
            {methods.map(({ id, name, estimate, fee }) => (
              <ChoiceCard
                key={id}
                name="method"
                value={id}
                checked={choice === id}
                onChange={() => setChoice(id)}
              >
                <span className="flex justify-between gap-4">
                  <span>
                    <strong className="block font-semibold">{name}</strong>
                    <span className="text-muted-foreground">{estimate}</span>
                  </span>
                  <span>{formatPrice(fee)}</span>
                </span>
              </ChoiceCard>
            ))}
          </div>
        </fieldset>
        {methods.some(({ sample }) => sample) ? (
          <p className="text-sm text-muted-foreground">
            Sample delivery options. The store’s real areas, times and fees haven’t been set yet.
          </p>
        ) : null}
        <FormFailure failure={failure} />
        <SubmitButton pending={pending} size="xl" className="self-start">
          Continue to review
        </SubmitButton>
      </FieldGroup>
    </form>
  );
}
