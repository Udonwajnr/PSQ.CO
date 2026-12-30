import "server-only";
import { getServerEnv } from "@/config/env";

const API = "https://api.paystack.co";
const TIMEOUT = 15_000;

/**
 * `kind` says what is known:
 *   refused   Paystack answered no. Nothing was started.
 *   missing   Paystack has no such transaction.
 *   unknown   no usable answer (timeout, lost connection, their error). It may or may not have worked.
 */
export class PaystackError extends Error {
  constructor(kind, message, { status, code, cause } = {}) {
    super(message, { cause });
    this.name = "PaystackError";
    this.kind = kind;
    this.status = status;
    this.code = code;
  }
}

/** "test", "live", or null when no key is set. */
export function paystackMode() {
  const key = getServerEnv().PAYSTACK_SECRET_KEY;
  return key ? key.split("_")[1] : null;
}

async function call(path, { method = "GET", body } = {}) {
  let response;
  let answer;
  try {
    response = await fetch(`${API}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${getServerEnv().PAYSTACK_SECRET_KEY}`,
        ...(body ? { "content-type": "application/json" } : {}),
      },
      body: body && JSON.stringify(body),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT),
    });
    answer = await response.json();
  } catch (cause) {
    // Neither the request nor the answer goes in the message: both can hold customer details.
    throw new PaystackError("unknown", "No usable answer from Paystack", { status: response?.status, cause });
  }
  if (response.ok && answer?.status === true && answer.data) return answer.data;
  const { status } = response;
  const code = typeof answer?.code === "string" ? answer.code : undefined;
  const missing = status === 404 || code === "transaction_not_found";
  const kind = missing ? "missing" : status >= 500 || status === 429 ? "unknown" : "refused";
  throw new PaystackError(kind, `Paystack answered ${status}`, { status, code });
}

/** `amount` is in kobo. Returns the address of Paystack's own payment page. */
export async function initializeTransaction({ email, amount, currency, reference, callbackUrl, metadata }) {
  const data = await call("/transaction/initialize", {
    method: "POST",
    body: { email, amount, currency, reference, callback_url: callbackUrl, metadata },
  });
  const url = URL.canParse(data.authorization_url) ? new URL(data.authorization_url) : null;
  if (data.reference !== reference || url?.protocol !== "https:" || !url.hostname.endsWith(".paystack.com")) {
    throw new PaystackError("unknown", "Paystack sent an answer that does not fit the request");
  }
  return { authorizationUrl: url.href, accessCode: String(data.access_code ?? "") };
}

/** What Paystack knows about a transaction. The only thing we ever believe about money. */
export async function verifyTransaction(reference) {
  const data = await call(`/transaction/verify/${encodeURIComponent(reference)}`);
  return {
    id: BigInt(data.id ?? 0),
    mode: data.domain,
    status: data.status,
    reference: data.reference,
    amount: data.amount,
    currency: data.currency,
    email: data.customer?.email ?? "",
    channel: data.channel ?? null,
    reason: data.gateway_response || data.message || null,
    paidAt: data.paid_at ? new Date(data.paid_at) : null,
  };
}
