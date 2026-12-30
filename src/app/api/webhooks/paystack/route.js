import { after } from "next/server";
import { refreshCatalogue } from "@/server/cache/catalogue";
import { logger } from "@/server/logging/logger";
import { sendDueNotifications } from "@/server/modules/notifications";
import { createRouteHandler } from "@/server/http/route-handler";
import { readBytes } from "@/server/http/validate";
import { receiveWebhook } from "@/server/modules/payments";

export const maxDuration = 60;
const MAX_BYTES = 256 * 1024;

/** The exact bytes are read first: the signature covers those, not the parsed JSON. */
export const POST = createRouteHandler(async (request) => {
  const rawBody = await readBytes(request, MAX_BYTES);
  const defer = (work) =>
    after(async () => {
      await work();
      refreshCatalogue(); // A paid order takes stock.
      await sendDueNotifications().catch((error) => logger.error("Outbox could not be emptied", { error }));
    });
  return receiveWebhook({ rawBody, headers: request.headers }, { defer });
});
