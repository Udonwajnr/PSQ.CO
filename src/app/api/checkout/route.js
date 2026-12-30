import { cartOwner, respondWithCart } from "@/server/http/cart-owner";
import { notifySoon } from "@/server/http/notify";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseJsonBody } from "@/server/http/validate";
import { placeOrder, placeOrderSchema } from "@/server/modules/orders";
import { limitAttempts } from "@/server/security/rate-limit";

/** Turns the caller's cart into an order that waits for payment. */
export const POST = createRouteHandler(async (request) => {
  const input = await parseJsonBody(request, placeOrderSchema);
  await limitAttempts(request.headers, "placeOrder", input.contact.email);
  const { order, cookie } = await placeOrder(await cartOwner(request), input);
  notifySoon();
  return respondWithCart(order, cookie, { status: 201 });
});
