import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/*
 * Paystack has two ways to sign a webhook, each with its own header and its own secret:
 *
 *   Paystack-Signature: t=<unix seconds>,v1=<key id>:<hex>[,v1=…]
 *     HMAC-SHA512 of "<t>.<raw body>" with the webhook secret, whsec_ included. The time stops
 *     someone sending an old webhook again. Several v1 entries appear while a secret is replaced.
 *   X-Paystack-Signature: <hex>
 *     The older one. HMAC-SHA512 of the raw body with the API secret key. No time.
 *
 * From Paystack's published samples: github.com/PaystackOSS/doc-code-snippets, doc/payments/webhooks.
 */
const TOLERANCE_SECONDS = 300;
const HEX = /^[0-9a-f]{128}$/;

const sign = (secret, ...parts) =>
  parts.reduce((hmac, part) => hmac.update(part), createHmac("sha512", secret)).digest();
const same = (expected, hex) => HEX.test(hex) && timingSafeEqual(expected, Buffer.from(hex, "hex"));

function checkTimed(rawBody, header, secret, now) {
  let time = null;
  const signatures = [];
  for (const part of header.split(",")) {
    const at = part.indexOf("=");
    const [key, value] = [part.slice(0, at).trim(), part.slice(at + 1).trim()];
    if (key === "t") {
      if (time !== null || !/^\d{1,12}$/.test(value)) return false;
      time = value;
    } else if (key === "v1" && value.includes(":")) {
      signatures.push(value.slice(value.indexOf(":") + 1));
    }
  }
  if (time === null || Math.abs(now - Number(time)) > TOLERANCE_SECONDS) return false;
  const expected = sign(secret, `${time}.`, rawBody);
  return signatures.some((hex) => same(expected, hex));
}

/**
 * `rawBody` is the exact bytes that arrived. Once a webhook secret is set, only the newer signature
 * counts: otherwise a sender could choose the weaker check by leaving the newer header out.
 */
export function verifySignature({ rawBody, headers, webhookSecret, secretKey, now = Date.now() / 1000 }) {
  if (webhookSecret) {
    const header = headers.get("paystack-signature");
    return header !== null && checkTimed(rawBody, header, webhookSecret, now);
  }
  const header = headers.get("x-paystack-signature");
  return Boolean(secretKey) && header !== null && same(sign(secretKey, rawBody), header);
}
