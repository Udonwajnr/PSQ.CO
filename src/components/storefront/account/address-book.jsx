"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { sendJson } from "@/lib/api";
import { AddressForm } from "@/components/storefront/account/address-form";
import { AddressLines } from "@/components/storefront/account/address-lines";
import { Button } from "@/components/ui/button";

const textButton = "min-h-11 lowercase underline underline-offset-4";

/** The list, or the form for one address: never both, so there is one thing to do at a time. */
export function AddressBook({ addresses, countries }) {
  const router = useRouter();
  const [editing, setEditing] = useState(null);
  const [message, setMessage] = useState(null);

  function finish(text) {
    setEditing(null);
    setMessage(text);
    router.refresh();
  }

  if (editing) {
    return (
      <AddressForm
        address={editing === "new" ? null : editing}
        countries={countries}
        first={addresses.length === 0}
        onSaved={() => finish("Your address is saved.")}
        onCancel={() => setEditing(null)}
      />
    );
  }

  return (
    <div className="border-t">
      <p role="status" className="text-sm empty:hidden [&:not(:empty)]:py-4">
        {message}
      </p>
      {addresses.length === 0 ? (
        <p className="py-6">You haven’t saved an address yet.</p>
      ) : (
        <ul className="grid sm:grid-cols-2 sm:gap-x-6">
          {addresses.map((address) => (
            <AddressCard
              key={address.id}
              address={address}
              onEdit={() => {
                setMessage(null);
                setEditing(address);
              }}
              onChanged={finish}
            />
          ))}
        </ul>
      )}
      <Button
        size="xl"
        className="mt-6"
        onClick={() => {
          setMessage(null);
          setEditing("new");
        }}
      >
        Add an address
      </Button>
    </div>
  );
}

function AddressCard({ address, onEdit, onChanged }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);
  const keep = useRef(null);
  useEffect(() => {
    if (asking) keep.current.focus();
  }, [asking]);

  async function change(options, message) {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      await sendJson(`/api/account/addresses/${address.id}`, options);
      onChanged(message);
    } catch (error) {
      setProblem(error.message);
    } finally {
      setBusy(false);
    }
  }

  const title = address.label || address.recipientName;
  return (
    <li className="flex flex-col border-b py-6">
      <div className="mb-2 flex items-baseline justify-between gap-4">
        <h2 className="min-w-0 type-heading break-words">{title}</h2>
        {address.isDefault ? <span className="text-sm text-muted-foreground">Default</span> : null}
      </div>
      <AddressLines address={{ ...address, country: address.countryName }} />
      {asking ? (
        <div className="mt-3 flex flex-wrap items-center gap-x-5">
          <p>Delete this address?</p>
          <button
            type="button"
            className={`${textButton} text-destructive`}
            onClick={() => change({ method: "DELETE" }, "The address is deleted.")}
          >
            {busy ? "Deleting…" : "Delete"}
          </button>
          <button ref={keep} type="button" className={textButton} onClick={() => setAsking(false)}>
            Keep it
          </button>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-x-5">
          <button type="button" className={textButton} aria-label={`Edit ${title}`} onClick={onEdit}>
            Edit
          </button>
          <button
            type="button"
            className={textButton}
            aria-label={`Delete ${title}`}
            onClick={() => setAsking(true)}
          >
            Delete
          </button>
          {address.isDefault ? null : (
            <button
              type="button"
              className={textButton}
              onClick={() =>
                change({ method: "PATCH", body: { isDefault: true } }, "Your default address is changed.")
              }
            >
              {busy ? "Saving…" : "Make default"}
            </button>
          )}
        </div>
      )}
      <p role="alert" className="text-sm text-destructive">
        {problem}
      </p>
    </li>
  );
}
