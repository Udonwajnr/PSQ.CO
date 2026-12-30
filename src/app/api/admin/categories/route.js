import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { listAllCategories } from "@/server/modules/catalogue";

/** Staff only: inactive categories too. */
export const GET = createRouteHandler(async (request) => {
  const actor = await authenticateStaff(request);
  return { items: await listAllCategories(actor) };
});
