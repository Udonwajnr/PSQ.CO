import "server-only";
import { requirePermission } from "@/server/auth/permissions";
import { getDatabase } from "@/server/db/connection";
import { serviceUnavailable } from "@/server/errors/app-error";
import { paystackMode } from "@/server/integrations/paystack";
import { findOrderId, getOrder, getOwnOrder } from "@/server/modules/orders";
import { trySettle } from "./settle";

export const paymentsReady = () => paystackMode() !== null;

/**
 * For the page a customer comes back to. Asks Paystack about this order's open attempt. `state` is
 * about that attempt; whether the order is paid is only ever in the order itself.
 */
export async function checkOrderPayment(actor, ref) {
  const orderId = await findOrderId(actor, ref);
  const attempt = await getDatabase().payment.findFirst({
    where: { orderId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  let state = null;
  if (attempt && paystackMode()) {
    const open = attempt.status === "PENDING" || attempt.status === "ABANDONED";
    state = open
      ? await trySettle(attempt.reference)
      : { SUCCESS: "paid", FAILED: "failed", REVERSED: "reversed" }[attempt.status];
  }
  return { state, order: await getOwnOrder(actor, ref) };
}

/** For staff: asks Paystack about every attempt again, finished ones too, so a refund shows up. */
export async function investigateOrder(actor, id) {
  requirePermission(actor, "orders.update");
  if (!paystackMode()) throw serviceUnavailable("Paystack isn’t set up yet.");
  const attempts = await getDatabase().payment.findMany({
    where: { orderId: id, status: { not: "REVERSED" } },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  const states = [];
  for (const { reference } of attempts) states.push(await trySettle(reference));
  if (states.length > 0 && states.every((state) => state === "unreachable")) {
    throw serviceUnavailable("Paystack didn’t answer. Try again in a minute.");
  }
  return getOrder({ ...actor, permissions: [...actor.permissions, "orders.read"] }, id);
}
