import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseId } from "@/server/http/validate";
import { revokeInvitation } from "@/server/modules/identity";

export const DELETE = createRouteHandler(async (request, { params }) => {
  const actor = await authenticateStaff(request);
  return revokeInvitation(actor, await parseId(params));
});
