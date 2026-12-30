import { authenticate } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseId } from "@/server/http/validate";
import { endSession } from "@/server/modules/identity";

export const DELETE = createRouteHandler(async (request, { params }) => {
  const actor = await authenticate(request);
  return endSession(actor, await parseId(params));
});
