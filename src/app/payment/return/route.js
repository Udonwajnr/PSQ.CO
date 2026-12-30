import { orderPath } from "@/lib/order-ref";
import { whoIsPaying } from "@/server/http/paying-cookie";

/**
 * Where Paystack sends people back, whether they paid or not. What Paystack adds to the address is not
 * read: it proves nothing. The order page asks Paystack itself.
 */
export function GET(request) {
  const ref = whoIsPaying(request);
  const page = ref ? `${orderPath(ref)}?returned=1` : "/order/find?returned=1";
  return new Response(null, { status: 303, headers: { location: page, "cache-control": "no-store" } });
}
