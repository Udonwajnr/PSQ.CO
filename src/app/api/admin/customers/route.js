import { authenticateStaff } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseSearchParams } from "@/server/http/validate";
import { listCustomers, listCustomersSchema } from "@/server/modules/customers";

/** Customer accounts, newest first. */
export const GET = createRouteHandler(async (request) =>
  listCustomers(await authenticateStaff(request), parseSearchParams(request, listCustomersSchema)),
);
