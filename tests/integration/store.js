import { createHmac } from "node:crypto";
import { expect, vi } from "vitest";
import { createClient, db, signInAs } from "./support";

/** Helpers for everything between the cart and the parcel. */

export const SECRET = "sk_test_0123456789abcdef";
export const WEBHOOK_SECRET = "whsec_test_0123456789";

const route = (path) => import(/* @vite-ignore */ `@/app/api/${path}/route`);
/** `send(client, "POST", "cart/items", { body })`; `[x]` in the path is filled from `params`. */
export async function send(client, method, path, { body, params, query, headers } = {}) {
  const handlers = await route(path);
  const url = `http://test/?${new URLSearchParams(query ?? {})}`;
  return client.call(handlers[method], { method, body, params, headers, url });
}

let count = 0;
/** A published product with one variant per entry of `stock`. Written through the real service. */
export async function makeProduct({ stock = [5], price = 1_000_000, ...rest } = {}) {
  const { createProduct } = await import("@/server/modules/catalogue");
  const { PERMISSIONS } = await import("@/server/auth/permissions");
  count += 1;
  const category =
    (await db.category.findFirst({ where: { slug: "rings" } })) ??
    (await db.category.create({ data: { name: "Rings", slug: "rings" } }));
  return createProduct(
    { id: null, permissions: PERMISSIONS },
    {
      name: `Ring ${count}`,
      categoryId: category.id,
      price,
      status: "published",
      shortDescription: "",
      description: "",
      materials: "",
      variants: stock.map((stockQuantity, index) => ({
        sku: `R${count}-${index}`,
        attributes: [{ name: "Size", value: String(50 + index) }],
        price: null,
        salePrice: null,
        active: true,
        stockQuantity,
      })),
      ...rest,
    },
  );
}

export const add = (client, product, quantity = 1, index = 0) =>
  send(client, "POST", "cart/items", {
    body: { productId: product.id, variantId: product.variants[index].id, quantity },
  });
export const cartOf = async (client) => (await send(client, "GET", "cart")).data;

export const CONTACT = {
  firstName: "Ada",
  lastName: "Obi",
  email: "ada@example.com",
  phone: "+2348012345678",
};
export const ADDRESS = {
  recipientName: "Ada Obi",
  phone: "+2348012345678",
  street: "1 Marina Road",
  city: "Lagos Island",
  state: "Lagos State",
  country: "NG",
};

export const quote = (client, query = {}) =>
  send(client, "GET", "checkout/quote", {
    query: { country: "NG", state: "Lagos", deliveryMethod: "lagos", ...query },
  });

export async function checkout(client, { agreement, ...rest } = {}) {
  const body = {
    checkoutKey: crypto.randomUUID(),
    agreement: agreement ?? (await quote(client)).data.agreement ?? "0".repeat(64),
    contact: CONTACT,
    address: ADDRESS,
    deliveryMethod: "lagos",
    ...rest,
  };
  return send(client, "POST", "checkout", { body });
}

let visitors = 0;
export const visitor = () => createClient({ ip: `198.51.100.${(visitors += 1) % 250}` });

/** A visitor who has just placed an order for `lines` of [product, quantity]. */
export async function placedOrder(lines, client = visitor()) {
  for (const [product, quantity] of lines)
    expect((await add(client, product, quantity)).error).toBeUndefined();
  const answer = await checkout(client);
  expect(answer.error).toBeUndefined();
  const order = await db.order.findUnique({ where: { number: answer.data.number } });
  return { client, id: order.id, number: order.number, key: answer.data.key, total: Number(order.total) };
}

export const stockOf = async (product, index = 0) => {
  const { onHand, reserved } = await db.inventoryItem.findUnique({
    where: { variantId: product.variants[index].id },
  });
  return { onHand, reserved };
};

/** Paystack, made up. No test ever reaches the real one. */
export function fakePaystack() {
  const transactions = new Map();
  let nextId = 5_000_000_000; // Larger than 32 bits, as real ones are.
  const state = { mode: null, calls: [] };
  const answer = (status, body) => new Response(JSON.stringify(body), { status });

  vi.stubGlobal("fetch", async (url, options = {}) => {
    const { hostname, pathname } = new URL(url);
    if (hostname !== "api.paystack.co") throw new Error(`A test tried to reach ${hostname}`);
    expect(options.headers.authorization).toBe(`Bearer ${SECRET}`);
    state.calls.push(pathname.split("/").slice(0, 3).join("/"));
    if (state.mode === "down") throw new TypeError("fetch failed");
    if (pathname === "/transaction/initialize") {
      if (state.mode === "refuse")
        return answer(400, { status: false, message: "Invalid", code: "invalid_params" });
      if (state.mode === "error") return answer(502, { status: false });
      const sent = JSON.parse(options.body);
      nextId += 1;
      transactions.set(sent.reference, {
        id: nextId,
        domain: "test",
        status: "abandoned",
        reference: sent.reference,
        amount: sent.amount,
        currency: sent.currency,
        customer: { email: sent.email },
        channel: "card",
        gateway_response: "The transaction was not completed",
        paid_at: null,
      });
      if (state.mode === "lost") throw new DOMException("timed out", "TimeoutError");
      const data = {
        authorization_url: `https://checkout.paystack.com/${nextId}`,
        access_code: String(nextId),
        reference: sent.reference,
      };
      return answer(200, { status: true, message: "ok", data });
    }
    const found = transactions.get(decodeURIComponent(pathname.split("/").at(-1)));
    if (!found) return answer(404, { status: false, message: "Not found", code: "transaction_not_found" });
    return answer(200, { status: true, message: "ok", data: found });
  });

  return {
    state,
    transactions,
    /** What happens on Paystack's side: the customer pays, is declined, or is refunded. */
    set: (reference, change) => Object.assign(transactions.get(reference), change),
    pay: (reference, change = {}) =>
      Object.assign(transactions.get(reference), {
        status: "success",
        gateway_response: "Successful",
        paid_at: new Date().toISOString(),
        ...change,
      }),
  };
}

export const startPayment = ({ client, key }) =>
  send(client, "POST", "orders/[ref]/payment", { params: { ref: key } });
export const checkPayment = ({ client, key }) =>
  send(client, "POST", "orders/[ref]/payment/verify", { params: { ref: key } });
export const attemptsOf = (order) =>
  db.payment.findMany({ where: { orderId: order.id }, orderBy: { createdAt: "asc" } });
export const lastReference = async (order) => (await attemptsOf(order)).at(-1).reference;

export async function paidOrder(paystack, lines) {
  const order = await placedOrder(lines);
  expect((await startPayment(order)).error).toBeUndefined();
  paystack.pay(await lastReference(order));
  expect((await checkPayment(order)).data.state).toBe("paid");
  return order;
}

/** Sends a signed webhook. The work after the answer is finished before this returns. */
export async function webhook(
  body,
  { secret = WEBHOOK_SECRET, time = Math.floor(Date.now() / 1000), headers } = {},
) {
  const { receiveWebhook } = await import("@/server/modules/payments");
  const rawBody = Buffer.from(typeof body === "string" ? body : JSON.stringify(body));
  const hex = createHmac("sha512", secret).update(`${time}.`).update(rawBody).digest("hex");
  const sent = new Headers(headers ?? { "paystack-signature": `t=${time},v1=whk_1:${hex}` });
  const work = [];
  const answer = await receiveWebhook({ rawBody, headers: sent }, { defer: (job) => work.push(job()) });
  await Promise.all(work);
  return answer;
}
export const charge = (reference, data = {}) => ({ event: "charge.success", data: { reference, ...data } });

export const staff = (permissions, role = "MANAGER", email = `${role}@example.com`.toLowerCase()) =>
  signInAs({ email, role, permissions, ip: "192.0.2.1" });

/** Makes the parcel of a packed order. `details` can hold tracking and dates. */
export const makeParcel = (client, order, details = {}) =>
  send(client, "POST", "admin/orders/[id]/shipments", {
    params: { id: order.id },
    body: { carrier: "Test courier", ...details },
  });
export const moveParcel = (client, id, to, note = "") =>
  send(client, "POST", "admin/shipments/[id]/move", { params: { id }, body: { to, note } });
