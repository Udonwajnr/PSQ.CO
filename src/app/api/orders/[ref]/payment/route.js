import { getOptionalActor } from "@/server/auth/session";
import { startedPaying } from "@/server/http/paying-cookie";
import { createRouteHandler } from "@/server/http/route-handler";
import { startPayment } from "@/server/modules/payments";
import { limitAttempts } from "@/server/security/rate-limit";

/** Opens a payment. The request has no body: the amount is whatever the order says. */
export const POST = createRouteHandler(async (request, { params }) => {
  const { ref } = await params;
  await limitAttempts(request.headers, "startPayment", ref);
  return startedPaying(await startPayment(await getOptionalActor(request), ref), ref);
});
