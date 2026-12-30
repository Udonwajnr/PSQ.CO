import { getOptionalActor } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { getOwnOrder } from "@/server/modules/orders";

/** `ref` is an order number for its signed-in owner, or the key from a private link for anyone who has it. */
export const GET = createRouteHandler(async (request, { params }) =>
  getOwnOrder(await getOptionalActor(request), (await params).ref),
);
