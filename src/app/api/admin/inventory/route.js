import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseSearchParams } from "@/server/http/validate";
import { listInventory, listInventorySchema } from "@/server/modules/inventory";

/** Use `?level=restock` for everything low or out. */
export const GET = createRouteHandler(async (request) =>
  listInventory(await authenticateStaff(request), parseSearchParams(request, listInventorySchema)),
);
