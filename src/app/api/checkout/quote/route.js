import { cartOwner, respondWithCart } from "@/server/http/cart-owner";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseSearchParams } from "@/server/http/validate";
import { quoteCheckout, quoteSchema } from "@/server/modules/orders";

/** What the caller's cart costs, delivered to an address. Changes nothing. */
export const GET = createRouteHandler(async (request) => {
  const input = parseSearchParams(request, quoteSchema);
  const { summary, cookie } = await quoteCheckout(await cartOwner(request), input);
  return respondWithCart(summary, cookie);
});
