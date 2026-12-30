import { notifySoon } from "@/server/http/notify";
import { createRouteHandler } from "@/server/http/route-handler";
import { readBytes } from "@/server/http/validate";
import { receiveShippingWebhook } from "@/server/modules/orders";

const MAX_BYTES = 256 * 1024;

/**
 * News from a courier. 404 for every courier that isn't connected, and none is yet. The exact bytes go
 * to the courier's own code, which checks the signature before anything is read.
 */
export const POST = createRouteHandler(async (request, { params }) => {
  const { provider } = await params;
  const rawBody = await readBytes(request, MAX_BYTES);
  const answer = await receiveShippingWebhook(provider, { rawBody, headers: request.headers });
  notifySoon();
  return answer;
});
