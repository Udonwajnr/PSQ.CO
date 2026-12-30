import { getOptionalActor } from "@/server/auth/session";
import { notifySoon } from "@/server/http/notify";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseJsonBody } from "@/server/http/validate";
import { cancelOwnOrder, customerCancelSchema } from "@/server/modules/orders";
import { limitAttempts } from "@/server/security/rate-limit";

/** Cancels an unpaid order. For a paid one it asks the store. */
export const POST = createRouteHandler(async (request, { params }) => {
  const { ref } = await params;
  const input = await parseJsonBody(request, customerCancelSchema);
  await limitAttempts(request.headers, "orderRequest", ref);
  const order = await cancelOwnOrder(await getOptionalActor(request), ref, input);
  notifySoon();
  return order;
});
