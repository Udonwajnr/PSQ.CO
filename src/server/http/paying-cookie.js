import "server-only";
import { siteConfig } from "@/config/site";
import { ORDER_REF } from "@/lib/order-ref";

/*
 * Remembers which order this browser is paying, for when Paystack sends it back. The order's private
 * key therefore never has to be part of an address that Paystack sees.
 */
const NAME = "store.paying";
const secure = siteConfig.url.startsWith("https://") ? "; Secure" : "";

export function startedPaying(data, ref) {
  const response = Response.json({ data });
  response.headers.append(
    "set-cookie",
    `${NAME}=${ref}; Path=/payment; HttpOnly; SameSite=Lax; Max-Age=86400${secure}`,
  );
  return response;
}

export function whoIsPaying(request) {
  const ref = request.cookies.get(NAME)?.value ?? "";
  return ORDER_REF.test(ref) ? ref : null;
}
