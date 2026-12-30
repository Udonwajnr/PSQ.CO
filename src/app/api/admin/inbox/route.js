import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseSearchParams } from "@/server/http/validate";
import { listMessages, listMessagesSchema } from "@/server/modules/inbox";

export const GET = createRouteHandler(async (request) =>
  listMessages(await authenticateStaff(request), parseSearchParams(request, listMessagesSchema)),
);
