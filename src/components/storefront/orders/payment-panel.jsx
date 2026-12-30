"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { sendJson } from "@/lib/api";
import { formatPrice } from "@/lib/catalogue";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

/** A bank can take a moment to answer. After these tries the customer decides when to ask again. */
const RETRY_AFTER = [3000, 5000, 8000, 12_000];

/** What the last answer from Paystack means. `paid` is not here: only the order itself says that. */
const OUTCOMES = {
  progress: {
    title: "Your payment is being confirmed",
    text: "Your bank hasn’t finished yet. You don’t need to pay again. This page can be closed: the order updates by itself.",
    again: true,
  },
  unreachable: {
    title: "We can’t confirm your payment yet",
    text: "Paystack didn’t answer. If you paid, your money is safe and the order will update by itself. Don’t pay again before checking.",
    again: true,
  },
  failed: {
    title: "The payment didn’t go through",
    text: "Your order is saved. Try again, or use another card or method.",
  },
  unfinished: {
    title: "The payment wasn’t finished",
    text: "Your order is saved. You can still pay for it below.",
  },
};

/**
 * Everything about paying one order. Coming back from Paystack proves nothing, so `returned` only
 * starts a check; success is shown when the server's own order says it is paid.
 */
export function PaymentPanel({ orderRef, order, ready, returned }) {
  const router = useRouter();
  const [busy, setBusy] = useState(returned && !order.paid ? "checking" : null);
  const [outcome, setOutcome] = useState(null);
  const [problem, setProblem] = useState(null);
  const heading = useRef(null);
  const timer = useRef(null);
  const cameBack = useRef(returned);

  async function check(attempt = 0) {
    clearTimeout(timer.current);
    setBusy("checking");
    setProblem(null);
    try {
      const { state, order: fresh } = await sendJson(`/api/orders/${orderRef}/payment/verify`);
      setOutcome(state);
      if (state === "progress" && attempt < RETRY_AFTER.length) {
        timer.current = setTimeout(() => check(attempt + 1), RETRY_AFTER[attempt]);
        return; // Still checking.
      }
      if (fresh.paymentStatus === "PAID" || fresh.paymentStatus === "REVERSED") {
        router.refresh();
        return; // Busy until the page has the new order.
      }
    } catch (error) {
      setProblem(error.message);
    }
    setBusy(null);
  }

  async function pay() {
    if (busy) return;
    setBusy("opening");
    setProblem(null);
    setOutcome(null);
    try {
      const { url } = await sendJson(`/api/orders/${orderRef}/payment`);
      if (url) {
        setBusy("leaving");
        window.location.assign(url);
        return;
      }
      await check(); // Nothing to open: an earlier payment went through, or is on its way.
    } catch (error) {
      setProblem(error.message);
      setBusy(null);
      router.refresh();
    }
  }

  const onReturn = useEffectEvent(() => {
    if (!returned) return;
    // Reloading the page later should not look like another return.
    window.history.replaceState(null, "", window.location.pathname);
    if (!order.paid) check();
  });
  // The browser's Back button can bring back this page as it was left, still "opening Paystack".
  const onShown = useEffectEvent((event) => {
    if (event.persisted && busy === "leaving") check();
  });
  useEffect(() => {
    onReturn();
    window.addEventListener("pageshow", onShown);
    return () => {
      window.removeEventListener("pageshow", onShown);
      clearTimeout(timer.current);
    };
  }, []);

  useEffect(() => {
    if (order.paid && cameBack.current) heading.current?.focus();
  }, [order.paid]);

  if (order.paid) {
    return (
      <Panel ref={heading} title="Payment received" strong>
        <p>
          Thank you. {formatPrice(order.total)} was paid{order.paidOn ? ` on ${order.paidOn}` : ""}, confirmed
          by Paystack.
        </p>
      </Panel>
    );
  }
  if (busy === "checking" && !order.reversed) {
    return (
      <Panel title={outcome === "progress" ? OUTCOMES.progress.title : "Checking your payment"} spinning>
        <p>
          {outcome === "progress"
            ? OUTCOMES.progress.text
            : "We’re asking Paystack how it went. This takes a few seconds."}
        </p>
      </Panel>
    );
  }
  if (busy === "leaving") {
    return (
      <Panel title="Taking you to Paystack" spinning>
        <p>You’ll pay on Paystack’s own page, then come back here.</p>
      </Panel>
    );
  }
  if (order.reversed || (!order.canPay && !order.started)) return null;

  const result = OUTCOMES[outcome];
  return (
    <Panel
      title={result?.title ?? (order.canPay ? `Pay ${formatPrice(order.total)}` : "Payment not confirmed")}
    >
      {result ? <p>{result.text}</p> : null}
      {!result && order.canPay ? (
        <p>
          Your order is saved but not paid. Pay by {order.payBefore}; after that it’s cancelled. Card details
          are entered on Paystack’s page and never reach this website.
        </p>
      ) : null}
      {ready ? null : (
        <p role="alert" className="mt-4 border-l-2 border-foreground pl-3">
          Online payment isn’t set up yet, so this order can’t be paid right now.
        </p>
      )}
      <p role="alert" className="mt-4 border-l-2 border-destructive pl-3 text-destructive empty:hidden">
        {problem}
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        {order.canPay && ready && !result?.again ? (
          <Button
            size="xl"
            onClick={pay}
            aria-disabled={busy === "opening" || undefined}
            className="min-w-64"
          >
            {busy === "opening" ? (
              <>
                <Spinner aria-hidden="true" role="presentation" />
                Opening Paystack…
              </>
            ) : result || problem ? (
              "Try the payment again"
            ) : (
              "Pay with Paystack"
            )}
          </Button>
        ) : null}
        {ready && (result?.again || (order.started && !result)) ? (
          <button
            type="button"
            onClick={() => check()}
            className="min-h-11 lowercase underline underline-offset-4"
          >
            {result?.again ? "Check again" : "I already paid, check it"}
          </button>
        ) : null}
      </div>
    </Panel>
  );
}

function Panel({ title, children, spinning, strong, ref }) {
  return (
    <section
      role="status"
      className={`border border-foreground p-5 sm:p-7 ${strong ? "bg-foreground text-background" : ""}`}
    >
      <h2
        ref={ref}
        tabIndex={-1}
        className="mb-3 flex items-center gap-3 text-2xl leading-tight font-semibold tracking-tight outline-none"
      >
        {spinning ? <Spinner aria-hidden="true" role="presentation" className="size-5" /> : null}
        {title}
      </h2>
      <div className="max-w-prose">{children}</div>
    </section>
  );
}
