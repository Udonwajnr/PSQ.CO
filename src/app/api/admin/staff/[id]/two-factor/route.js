import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseId } from "@/server/http/validate";
import { resetStaffTwoFactor } from "@/server/modules/identity";

/** Switches off someone's two-step sign-in after they lost their phone. */
export const DELETE = createRouteHandler(async (request, { params }) => {
  const actor = await authenticateStaff(request);
  return resetStaffTwoFactor(actor, await parseId(params));
});
