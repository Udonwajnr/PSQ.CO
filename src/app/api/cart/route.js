import { cartOwner, respondWithCart } from "@/server/http/cart-owner";
import { createRouteHandler } from "@/server/http/route-handler";
import { clearCart, viewCart } from "@/server/modules/cart";

/** The caller's own cart, with today's prices and stock. */
export const GET = createRouteHandler(async (request) => {
  const { cart, cookie } = await viewCart(await cartOwner(request));
  return respondWithCart(cart, cookie);
});

export const DELETE = createRouteHandler(async (request) => {
  const { cart, cookie } = await clearCart(await cartOwner(request));
  return respondWithCart(cart, cookie);
});
