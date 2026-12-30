import { authenticateStaff } from "@/server/auth/session";
import { notifySoon } from "@/server/http/notify";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseId } from "@/server/http/validate";
import { retryNotification } from "@/server/modules/notifications";

/** Only for a message that failed or got too old. */
export const POST = createRouteHandler(async (request, { params }) => {
  const actor = await authenticateStaff(request);
  const answer = await retryNotification(actor, await parseId(params));
  notifySoon();
  return answer;
});
