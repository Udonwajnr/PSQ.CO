import { getOptionalActor } from "@/server/auth/session";
import { refreshCatalogue } from "@/server/cache/catalogue";
import { notifySoon } from "@/server/http/notify";
import { createRouteHandler } from "@/server/http/route-handler";
import { checkOrderPayment } from "@/server/modules/payments";
import { limitAttempts } from "@/server/security/rate-limit";

/** Asks Paystack how the payment went. Nothing the browser says about it is read. */
export const POST = createRouteHandler(async (request, { params }) => {
  const { ref } = await params;
  await limitAttempts(request.headers, "checkPayment", ref);
  const result = await checkOrderPayment(await getOptionalActor(request), ref);
  if (result.state === "paid") {
    refreshCatalogue();
    notifySoon();
  }
  return result;
});
