import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseId } from "@/server/http/validate";
import { endStaffSessions } from "@/server/modules/identity";

/** Signs a member of staff out everywhere. */
export const DELETE = createRouteHandler(async (request, { params }) => {
  const actor = await authenticateStaff(request);
  return endStaffSessions(actor, await parseId(params));
});
