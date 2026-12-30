"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useForm } from "@/hooks/use-form";
import { sendJson } from "@/lib/api";
import { required } from "@/lib/form-checks";
import { FormFailure, SelectField, TextField } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { FieldGroup } from "@/components/ui/field";

const textButton = "min-h-11 lowercase underline underline-offset-4";

/** A question that opens in place. `free` cancels at once; otherwise the store is asked. */
export function CancelOrder({ orderRef, free }) {
  const [open, setOpen] = useState(false);
  return open ? (
    <CancelForm orderRef={orderRef} free={free} onClose={() => setOpen(false)} />
  ) : (
    <button type="button" className={textButton} onClick={() => setOpen(true)}>
      {free ? "Cancel this order" : "Ask to cancel this order"}
    </button>
  );
}

function CancelForm({ orderRef, free, onClose }) {
  const router = useRouter();
  const heading = useRef(null);
  useEffect(() => heading.current.focus(), []);
  const { formProps, field, failure, pending } = useForm({
    id: "cancel",
    submit: async (values) => {
      await sendJson(`/api/orders/${orderRef}/cancel`, { body: values });
      onClose();
      router.refresh();
    },
  });
  return (
    <form {...formProps} className="border border-foreground p-5">
      <h3 ref={heading} tabIndex={-1} className="mb-3 font-semibold outline-none">
        {free ? "Cancel this order?" : "Ask the store to cancel?"}
      </h3>
      <p className="mb-5 max-w-prose">
        {free
          ? "Nothing was paid, so nothing has to be returned. This can’t be undone."
          : "The store decides, and it may already have packed your order. If it is cancelled, your money is returned separately."}
      </p>
      <FieldGroup>
        <TextField {...field("reason")} label="Reason (optional)" maxLength={500} />
        <FormFailure failure={failure} />
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <SubmitButton pending={pending} size="xl">
            {free ? "Cancel order" : "Send request"}
          </SubmitButton>
          <button type="button" className={textButton} onClick={onClose}>
            Keep the order
          </button>
        </div>
      </FieldGroup>
    </form>
  );
}

export function ReturnItem({ orderRef, item }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { formProps, field, failure, pending } = useForm({
    id: `return-${item.id}`,
    checks: { reason: required("Say why you’re returning it.") },
    submit: async ({ quantity, reason }) => {
      await sendJson(`/api/orders/${orderRef}/returns`, {
        body: { orderItemId: item.id, quantity: Number(quantity), reason },
      });
      setOpen(false);
      router.refresh();
    },
  });
  if (!open) {
    return (
      <button type="button" className={`${textButton} text-sm`} onClick={() => setOpen(true)}>
        Return<span className="sr-only"> {item.name}</span>
      </button>
    );
  }
  return (
    <form {...formProps} className="mt-3 border border-foreground p-4">
      <FieldGroup>
        <SelectField
          {...field("quantity")}
          label="How many"
          options={Array.from({ length: item.returnable }, (_, index) => ({
            value: String(index + 1),
            label: String(index + 1),
          }))}
        />
        <TextField {...field("reason")} label="What is wrong with it?" maxLength={500} />
        <FormFailure failure={failure} />
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <SubmitButton pending={pending} size="xl">
            Ask to return
          </SubmitButton>
          <button type="button" className={textButton} onClick={() => setOpen(false)}>
            Close
          </button>
        </div>
      </FieldGroup>
    </form>
  );
}

/** A visitor's only way back to the order is this page's address. */
export function KeepLink() {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={textButton}
      onClick={async () => {
        await navigator.clipboard.writeText(window.location.origin + window.location.pathname).then(
          () => setCopied(true),
          () => {},
        );
      }}
    >
      <span role="status">{copied ? "Link copied" : "Copy the link"}</span>
    </button>
  );
}
