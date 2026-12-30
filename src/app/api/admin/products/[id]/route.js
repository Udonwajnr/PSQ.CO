import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseId } from "@/server/http/validate";
import { getAnyProduct } from "@/server/modules/catalogue";

/** Staff only: any status. */
export const GET = createRouteHandler(async (request, { params }) => {
  const actor = await authenticateStaff(request);
  return getAnyProduct(actor, await parseId(params));
});
