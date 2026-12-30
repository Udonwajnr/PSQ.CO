import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseSearchParams } from "@/server/http/validate";
import { listNotifications, listNotificationsSchema } from "@/server/modules/notifications";

export const GET = createRouteHandler(async (request) =>
  listNotifications(await authenticateStaff(request), parseSearchParams(request, listNotificationsSchema)),
);
