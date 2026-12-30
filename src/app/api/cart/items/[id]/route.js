import { cartOwner, respondWithCart } from "@/server/http/cart-owner";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseId, parseJsonBody } from "@/server/http/validate";
import { changeQuantity, changeQuantitySchema, removeFromCart } from "@/server/modules/cart";
import { limitAttempts } from "@/server/security/rate-limit";

export const PATCH = createRouteHandler(async (request, { params }) => {
  const id = await parseId(params);
  const input = await parseJsonBody(request, changeQuantitySchema);
  await limitAttempts(request.headers, "cart");
  const { cart, cookie } = await changeQuantity(await cartOwner(request), id, input);
  return respondWithCart(cart, cookie);
});

export const DELETE = createRouteHandler(async (request, { params }) => {
  const id = await parseId(params);
  await limitAttempts(request.headers, "cart");
  const { cart, cookie } = await removeFromCart(await cartOwner(request), id);
  return respondWithCart(cart, cookie);
});
