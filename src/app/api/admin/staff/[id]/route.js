import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseId, parseJsonBody } from "@/server/http/validate";
import { updateStaff, updateStaffSchema } from "@/server/modules/identity";

/** Role, permissions or status. The service refuses changes to oneself, an equal or a superior. */
export const PATCH = createRouteHandler(async (request, { params }) => {
  const actor = await authenticateStaff(request);
  const id = await parseId(params);
  return updateStaff(actor, id, await parseJsonBody(request, updateStaffSchema));
});
