import { cartOwner, respondWithCart } from "@/server/http/cart-owner";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseJsonBody } from "@/server/http/validate";
import { addToCart, addToCartSchema } from "@/server/modules/cart";
import { limitAttempts } from "@/server/security/rate-limit";

export const POST = createRouteHandler(async (request) => {
  const input = await parseJsonBody(request, addToCartSchema);
  await limitAttempts(request.headers, "cart");
  const { cart, added, cookie } = await addToCart(await cartOwner(request), input);
  return respondWithCart({ cart, added }, cookie, { status: 201 });
});
