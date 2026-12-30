"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cart as cartStore, useCart } from "@/hooks/use-cart";
import { ApiError, sendJson } from "@/lib/api";
import { formatPrice } from "@/lib/catalogue";
import { orderPath } from "@/lib/order-ref";
import { FormFailure } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { AddressLines } from "@/components/storefront/account/address-lines";
import { AddressStep } from "@/components/storefront/checkout/address-step";
import { ContactStep } from "@/components/storefront/checkout/contact-step";
import { DeliveryStep } from "@/components/storefront/checkout/delivery-step";
import { OrderLine, OrderTotals } from "@/components/storefront/orders/order-line";
import { LinkButton } from "@/components/shared/link-button";
import { Button } from "@/components/ui/button";

const STEPS = ["contact", "address", "delivery", "review"];

/** The browser never works out an amount: this asks the server what the cart costs, delivered there. */
async function fetchQuote(destination, deliveryMethod) {
  const query = new URLSearchParams(
    destination.id
      ? { addressId: destination.id }
      : { country: destination.country, state: destination.state },
  );
  if (deliveryMethod) query.set("deliveryMethod", deliveryMethod);
  const response = await fetch(`/api/checkout/quote?${query}`).catch(() => null);
  const answer = await response?.json().catch(() => null);
  if (!response?.ok) throw new ApiError(response?.status ?? 0, answer?.error);
  return answer.data;
}

export function Checkout({ profile, addresses, countries }) {
  const router = useRouter();
  const { cart, status } = useCart();
  const [step, setStep] = useState("contact");
  const [contact, setContact] = useState(null);
  /** `{ address, save }`. A saved address has an `id`. */
  const [destination, setDestination] = useState(null);
  const [methodId, setMethodId] = useState(null);
  const [quote, setQuote] = useState(null);
  const [placing, setPlacing] = useState(false);
  const [placed, setPlaced] = useState(false);
  const [failure, setFailure] = useState(null);
  /** The same for every try, so a repeated press can never make a second order. */
  const checkoutKey = useRef(null);

  // The cart can still be changed in the drawer. Then the agreed total is out of date.
  const contents = cart.lines.map((line) => `${line.id}:${line.quantity}:${line.price}`).join();
  const quoted = useRef(null);
  useEffect(() => {
    if (step !== "review" || placed || quoted.current === null || quoted.current === contents) return;
    quoted.current = contents;
    let current = true;
    fetchQuote(destination.address, methodId).then(
      (fresh) => current && setQuote(fresh),
      () => current && setQuote((old) => ({ ...old, agreement: null })),
    );
    return () => {
      current = false;
    };
  }, [contents, step, placed, destination, methodId]);

  if (placed) return <Message title="Your order is placed">Opening it now…</Message>;
  if (cart.lines.length === 0) {
    if (status === "error") {
      return (
        <Message
          title="Checkout"
          action={
            <Button size="xl" onClick={cartStore.refresh}>
              Try again
            </Button>
          }
        >
          Your cart couldn’t be loaded. Nothing in it is lost.
        </Message>
      );
    }
    if (status !== "ready") return <CheckoutLoading />;
    return (
      <Message
        title="Your cart is empty"
        action={
          <LinkButton size="xl" href="/shop">
            Shop all pieces
          </LinkButton>
        }
      >
        Add a piece, then come back here to order it.
      </Message>
    );
  }

  async function chooseAddress(next) {
    const fresh = await fetchQuote(next.address);
    setDestination(next);
    setQuote(fresh);
    setMethodId(fresh.methods.some(({ id }) => id === methodId) ? methodId : (fresh.methods[0]?.id ?? null));
    setStep("delivery");
  }

  async function chooseMethod(id) {
    const fresh = await fetchQuote(destination.address, id);
    quoted.current = contents;
    setMethodId(id);
    setQuote(fresh);
    setFailure(null);
    setStep("review");
  }

  async function place() {
    if (placing) return;
    setPlacing(true);
    setFailure(null);
    checkoutKey.current ??= crypto.randomUUID();
    const { address, save } = destination;
    try {
      const order = await sendJson("/api/checkout", {
        body: {
          checkoutKey: checkoutKey.current,
          agreement: quote.agreement,
          contact,
          ...(address.id ? { addressId: address.id } : { address, ...(save ? { saveAddress: true } : {}) }),
          deliveryMethod: methodId,
        },
      });
      setPlaced(true);
      cartStore.refresh();
      router.replace(orderPath(profile ? order.number : order.key));
    } catch (error) {
      const [field, message] = Object.entries(error.fields ?? {})[0] ?? [];
      setFailure(message ? { message } : error);
      if (field?.startsWith("contact")) setStep("contact");
      else if (field?.startsWith("address")) setStep("address");
      else {
        // Usually a price or the stock changed: show the new total beside the reason.
        cartStore.refresh();
        await fetchQuote(address, methodId).then(setQuote, () => {});
      }
    } finally {
      setPlacing(false);
    }
  }

  const position = STEPS.indexOf(step);
  const stage = (name) => {
    const index = STEPS.indexOf(name);
    return {
      number: index + 1,
      state: index === position ? "open" : index < position ? "done" : "ahead",
      onEdit: () => {
        setFailure(null);
        setStep(name);
      },
    };
  };
  const method = quote?.methods.find(({ id }) => id === methodId);
  const agreed = step === "review" && quote ? quote : null;
  const lines = agreed?.lines ?? cart.lines;

  return (
    <div className="grid items-start gap-x-6 gap-y-10 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <h1 className="mb-8 animate-focus-in type-title md:mb-12">Checkout</h1>
        {!cart.ready ? (
          <div role="alert" className="mb-6 border border-foreground p-4">
            <p>Something in your cart can’t be bought any more.</p>
            <button
              type="button"
              className="min-h-11 lowercase underline underline-offset-4"
              onClick={() => cartStore.setOpen(true)}
            >
              Look at your cart
            </button>
          </div>
        ) : null}
        <Step
          title="Your details"
          {...stage("contact")}
          summary={
            contact ? (
              <>
                <p>
                  {contact.firstName} {contact.lastName}
                </p>
                <p className="break-all">{contact.email}</p>
                <p>{contact.phone}</p>
              </>
            ) : null
          }
        >
          {failure ? <FormFailure failure={failure} /> : null}
          <ContactStep
            start={contact ?? profile}
            signedIn={Boolean(profile)}
            onDone={(values) => {
              setContact(values);
              setFailure(null);
              setStep(destination ? (quote?.agreement ? "review" : "delivery") : "address");
            }}
          />
        </Step>
        <Step
          title="Delivery address"
          {...stage("address")}
          summary={
            destination ? (
              <AddressLines
                address={{
                  ...destination.address,
                  country: countries.find(({ value }) => value === destination.address.country)?.label,
                }}
              />
            ) : null
          }
        >
          {failure ? <FormFailure failure={failure} /> : null}
          <AddressStep
            contact={contact}
            addresses={addresses}
            countries={countries}
            chosen={destination}
            canSave={Boolean(profile)}
            onDone={chooseAddress}
          />
        </Step>
        <Step
          title="Delivery method"
          {...stage("delivery")}
          summary={
            method ? (
              <p>
                {method.name}, {formatPrice(method.fee)}. {method.estimate}.
              </p>
            ) : null
          }
        >
          <DeliveryStep
            methods={quote?.methods ?? []}
            chosen={methodId}
            onDone={chooseMethod}
            onChangeAddress={() => setStep("address")}
          />
        </Step>
        <Step title="Review and place your order" {...stage("review")}>
          <p className="max-w-prose">
            Check your details and the pieces. Placing the order charges nothing: you pay on the next page,
            through Paystack.
          </p>
          <div className="mt-6 space-y-4">
            <FormFailure failure={failure} />
            <SubmitButton
              type="button"
              onClick={() => quote?.agreement && cart.ready && place()}
              disabled={!placing && (!quote?.agreement || !cart.ready)}
              pending={placing}
              busy="Placing your order…"
              size="xl"
              className="w-full sm:w-auto sm:min-w-72"
            >
              Place order, {formatPrice(quote?.total ?? 0)}
            </SubmitButton>
          </div>
        </Step>
      </div>

      <aside aria-labelledby="summary-title" className="lg:sticky lg:top-24 lg:col-span-4 lg:col-start-9">
        <div className="flex items-baseline justify-between border-b border-foreground pb-3">
          <h2 id="summary-title" className="type-heading">
            Your order
          </h2>
          <button
            type="button"
            className="min-h-11 text-sm lowercase underline underline-offset-4"
            onClick={() => cartStore.setOpen(true)}
          >
            Edit cart
          </button>
        </div>
        <ul>
          {lines.map((line) => (
            <OrderLine key={line.id} {...line} total={line.problem ? 0 : line.lineTotal}>
              {line.problem ? <p className="text-sm text-destructive">Can’t be bought right now</p> : null}
              {line.priceWas ? (
                <p className="text-sm">
                  Was {formatPrice(line.priceWas)} each, now {formatPrice(line.price)}.
                </p>
              ) : null}
            </OrderLine>
          ))}
        </ul>
        <OrderTotals
          subtotal={agreed?.subtotal ?? cart.subtotal}
          deliveryName={agreed?.delivery?.name}
          fee={agreed?.delivery?.fee ?? null}
          total={agreed?.total ?? cart.subtotal}
        />
      </aside>
    </div>
  );
}

/** One step is open at a time. Finished ones show what was entered; later ones only their name. */
function Step({ number, title, state, summary, onEdit, children }) {
  const heading = useRef(null);
  const before = useRef(state);
  useEffect(() => {
    // Moves the reader along, but not when the page first opens.
    if (state === "open" && before.current !== "open") heading.current.focus();
    before.current = state;
  }, [state]);

  return (
    <section className="border-t border-foreground py-6 last:border-b">
      <div className="flex items-baseline justify-between gap-4">
        <h2
          ref={heading}
          tabIndex={-1}
          aria-current={state === "open" ? "step" : undefined}
          className={`scroll-mt-24 type-heading outline-none ${state === "ahead" ? "text-muted-foreground" : ""}`}
        >
          <span className="mr-3 inline-block w-4">{number}</span>
          {title}
        </h2>
        {state === "done" ? (
          <button
            type="button"
            onClick={onEdit}
            className="min-h-11 shrink-0 lowercase underline underline-offset-4"
          >
            Edit<span className="sr-only"> {title.toLowerCase()}</span>
          </button>
        ) : null}
      </div>
      {state === "done" ? <div className="mt-2 text-muted-foreground sm:pl-7">{summary}</div> : null}
      {state === "open" ? (
        <div className="mt-6 animate-in space-y-6 duration-500 ease-settle fade-in slide-in-from-top-2 motion-reduce:animate-none sm:pl-7">
          {children}
        </div>
      ) : null}
    </section>
  );
}

function Message({ title, children, action }) {
  return (
    <div role="status" className="flex min-h-[40vh] flex-col items-start gap-6">
      <h1 className="type-title">{title}</h1>
      <p className="max-w-prose text-lg">{children}</p>
      {action}
    </div>
  );
}

export function CheckoutLoading() {
  return (
    <div role="status" className="grid gap-x-6 gap-y-10 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <h1 className="mb-8 type-title md:mb-12">Checkout</h1>
        <span className="sr-only">Loading…</span>
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="border-t py-6">
            <div className="h-6 w-48 animate-pulse bg-muted motion-reduce:animate-none" />
          </div>
        ))}
      </div>
      <div className="h-80 animate-pulse bg-muted motion-reduce:animate-none lg:col-span-4 lg:col-start-9" />
    </div>
  );
}
