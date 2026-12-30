import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseId, parseJsonBody } from "@/server/http/validate";
import { changeThreshold, getItem, thresholdSchema } from "@/server/modules/inventory";

export const GET = createRouteHandler(async (request, { params }) =>
  getItem(await authenticateStaff(request), await parseId(params)),
);

export const PATCH = createRouteHandler(async (request, { params }) => {
  const actor = await authenticateStaff(request);
  return changeThreshold(actor, await parseId(params), await parseJsonBody(request, thresholdSchema));
});
