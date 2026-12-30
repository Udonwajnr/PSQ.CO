import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { listStaff } from "@/server/modules/identity";

/** Needs staff.manage. */
export const GET = createRouteHandler(async (request) => ({
  items: await listStaff(await authenticateStaff(request)),
}));
